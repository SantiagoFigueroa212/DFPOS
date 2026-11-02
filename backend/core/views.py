from datetime import timedelta
from django.db.models import Sum
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import CierreCaja, Producto, Venta
from .serializers import CierreCajaSerializer, ProductoSerializer, VentaSerializer


class DescargarProductosView(generics.ListAPIView):
    """Descarga el catálogo completo o incremental según la última fecha de actualización."""
    serializer_class = ProductoSerializer

    def get_queryset(self):
        queryset = Producto.objects.all()
        desde = self.request.query_params.get('desde', None)
        if desde:
            fecha = parse_datetime(desde)
            if fecha:
                queryset = queryset.filter(actualizado_en__gt=fecha)
        return queryset


class SincronizarVentasView(APIView):
    """Recibe una o varias ventas realizadas localmente en la app de escritorio."""
    def post(self, request):
        datos = request.data
        if not isinstance(datos, list):
            datos = [datos]

        ventas_creadas = []
        errores = []

        for item in datos:
            uuid_local = item.get('uuid_local')
            # Evitar registrar ventas duplicadas si se reintentó el envío
            if Venta.objects.filter(uuid_local=uuid_local).exists():
                ventas_creadas.append(uuid_local)
                continue

            serializer = VentaSerializer(data=item)
            if serializer.is_valid():
                serializer.save()
                ventas_creadas.append(uuid_local)
            else:
                errores.append({'uuid_local': uuid_local, 'errores': serializer.errors})

        return Response({
            'status': 'ok',
            'sincronizadas': ventas_creadas,
            'errores': errores
        }, status=status.HTTP_207_MULTI_STATUS if errores else status.HTTP_200_OK)


class CierreCajaCreateView(generics.CreateAPIView):
    """Guarda el corte de caja diario y devuelva el recuento mensual si es día 1 del mes."""
    queryset = CierreCaja.objects.all()
    serializer_class = CierreCajaSerializer

    def create(self, request, *args, **kwargs):
        # 1. Guardar el cierre de caja regular del turno
        response = super().create(request, *args, **kwargs)

        # 2. Obtener la fecha local precisa
        ahora = timezone.localtime()
        es_primer_dia = ahora.day == 1

        resumen_mensual = None

        if es_primer_dia:
            # Inicio exacto del mes actual (ej: 2026-11-01 00:00:00)
            primer_segundo_mes_actual = ahora.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
            
            # Al restar 1 segundo, Python retrocede automáticamente al último segundo
            # del mes pasado, sin importar si tuvo 28, 29, 30 o 31 días.
            ultimo_segundo_mes_pasado = primer_segundo_mes_actual - timedelta(seconds=1)
            
            # Inicio del mes pasado (ej: 2026-10-01 00:00:00)
            primer_segundo_mes_pasado = ultimo_segundo_mes_pasado.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

            # Consultar PostgreSQL para las ventas del rango del mes anterior
            ventas_mes_anterior = Venta.objects.filter(
                fecha_venta__gte=primer_segundo_mes_pasado,
                fecha_venta__lte=ultimo_segundo_mes_pasado
            )

            efectivo = ventas_mes_anterior.filter(metodo_pago='EFECTIVO').aggregate(Sum('total'))['total__sum'] or 0.00
            tarjeta = ventas_mes_anterior.filter(metodo_pago='TARJETA').aggregate(Sum('total'))['total__sum'] or 0.00
            transferencia = ventas_mes_anterior.filter(metodo_pago='TRANSFERENCIA').aggregate(Sum('total'))['total__sum'] or 0.00
            total_general = efectivo + tarjeta + transferencia

            resumen_mensual = {
                'es_primer_dia': True,
                'periodo': {
                    'inicio': primer_segundo_mes_pasado.strftime('%Y-%m-%d'),
                    'fin': ultimo_segundo_mes_pasado.strftime('%Y-%m-%d')
                },
                'totales': {
                    'efectivo': float(efectivo),
                    'tarjeta': float(tarjeta),
                    'transferencia': float(transferencia),
                    'total_general': float(total_general)
                }
            }

        # 3. Adjuntar la información a la respuesta HTTP para que Electron la procese
        data = response.data
        data['resumen_mensual'] = resumen_mensual

        return Response(data, status=status.HTTP_201_CREATED)