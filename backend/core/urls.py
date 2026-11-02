from django.urls import path
from .views import DescargarProductosView, SincronizarVentasView, CierreCajaCreateView

urlpatterns = [
    path('productos/descargar/', DescargarProductosView.as_view(), name='productos-descargar'),
    path('ventas/sincronizar/', SincronizarVentasView.as_view(), name='ventas-sincronizar'),
    path('cierres/', CierreCajaCreateView.as_view(), name='cierre-caja'),
]