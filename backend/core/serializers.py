from rest_framework import serializers
from .models import Producto, Venta, DetalleVenta, CierreCaja

class ProductoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Producto
        fields = ['id', 'articulo', 'codigo_barras', 'precio', 'costo', 'stock', 'actualizado_en']

class DetalleVentaSerializer(serializers.ModelSerializer):
    class Meta:
        model = DetalleVenta
        fields = ['producto', 'nombre_articulo', 'precio_unitario', 'costo_unitario', 'cantidad', 'subtotal']

class VentaSerializer(serializers.ModelSerializer):
    detalles = DetalleVentaSerializer(many=True)

    class Meta:
        model = Venta
        fields = [
            'uuid_local', 'factura_folio', 'cliente', 'fecha_venta',
            'total', 'costo_total', 'metodo_pago', 'payment_id_mp', 'detalles'
        ]

    def create(self, validated_data):
        detalles_data = validated_data.pop('detalles')
        # Crear la cabecera de la venta
        venta = Venta.objects.create(**validated_data)
        
        # Crear cada renglón del detalle y actualizar stock en servidor
        for detalle in detalles_data:
            producto = detalle.get('producto')
            cantidad = detalle.get('cantidad')
            
            DetalleVenta.objects.create(venta=venta, **detalle)
            
            # Descontar stock si el producto existe
            if producto:
                producto.stock -= cantidad
                producto.save()
                
        return venta

class CierreCajaSerializer(serializers.ModelSerializer):
    class Meta:
        model = CierreCaja
        fields = ['id', 'fecha_hora_inicio', 'fecha_hora_fin', 'total_efectivo', 'total_tarjeta']