import uuid
from django.db import models

class Producto(models.Model):
    articulo = models.CharField(max_length=255, verbose_name="Nombre del Artículo")
    codigo_barras = models.CharField(max_length=100, unique=True)
    precio = models.DecimalField(max_digits=10, decimal_places=2)
    costo = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    stock = models.IntegerField(default=0)
    actualizado_en = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.articulo} - ${self.precio}"

class CierreCaja(models.Model):
    fecha_hora_inicio = models.DateTimeField()
    fecha_hora_fin = models.DateTimeField(null=True, blank=True)
    total_efectivo = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    total_tarjeta = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)

    def __str__(self):
        return f"Cierre #{self.id} ({self.fecha_hora_inicio.strftime('%Y-%m-%d %H:%M')})"

class Venta(models.Model):
    METODOS_PAGO = [
        ('EFECTIVO', 'Efectivo'),
        ('TARJETA', 'Tarjeta'),
        ('TRANSFERENCIA', 'Transferencia'),
    ]

    uuid_local = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    factura_folio = models.IntegerField(null=True, blank=True)
    cliente = models.CharField(max_length=255, default='PÚBLICO EN GENERAL')
    fecha_venta = models.DateTimeField()
    total = models.DecimalField(max_digits=10, decimal_places=2)
    costo_total = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    metodo_pago = models.CharField(max_length=20, choices=METODOS_PAGO, default='EFECTIVO')
    payment_id_mp = models.CharField(max_length=100, null=True, blank=True)
    cierre = models.ForeignKey(CierreCaja, on_delete=models.SET_NULL, null=True, blank=True, related_name='ventas')
    sincronizado_en = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Venta #{self.id} - Total: ${self.total}"

class DetalleVenta(models.Model):
    venta = models.ForeignKey(Venta, related_name='detalles', on_delete=models.CASCADE)
    producto = models.ForeignKey(Producto, on_delete=models.PROTECT, null=True, blank=True)
    nombre_articulo = models.CharField(max_length=255)
    precio_unitario = models.DecimalField(max_digits=10, decimal_places=2)
    costo_unitario = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    cantidad = models.IntegerField()
    subtotal = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"{self.cantidad}x {self.nombre_articulo}"