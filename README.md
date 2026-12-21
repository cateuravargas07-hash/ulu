# Ulu · descansa la vista

Ulu es un búho que vive en la bandeja de Windows y te avisa para descansar la vista con la regla
**20-20-20**: cada 20 minutos, mira algo a más de 6 metros durante 20 segundos.
Es la pauta habitual de los oftalmólogos; la evidencia es modesta, pero no cuesta nada.

## Uso

```
npm install
npm start
```

- Vive en la bandeja (el búho azul). **Clic** en el búho abre o cierra el panel; **clic derecho** → **Salir** para cerrarla del todo.
- **Tamaño**: *Compacta* es un panel pegado al icono de la bandeja que se esconde al hacer clic fuera, como los de Windows. *Pantalla completa* ocupa el monitor. Se cambia en Ajustes o con el botón de las cuatro esquinas.
- **Ulu se va llenando** mientras se acerca el descanso: azul claro recién descansado, azul a media cuenta y, en el último tramo, lila y luego coral. En pausa se pone gris.
- **El aviso** empieza con 5 s de preparación. Durante el descanso, si el sonido está activado, no muestra cuenta atrás: puedes apartar la vista y un «ding» de tres notas te avisa al acabar. **+5 min** lo pospone y **Saltar** (o `Esc`) lo descarta; el primer segundo y medio ignora los clics, por si estabas haciendo clic justo cuando apareció.
- **No molestar** (activo por defecto): si estás con algo a pantalla completa (vídeo, juego, presentación) o con el micrófono en uso (una llamada), el aviso espera y vuelve a mirar cada minuto.
- **Recordar parpadear** (activo por defecto): cada 4 minutos Ulu parpadea dos veces en la bandeja.
- **Detectar si me voy**: 5 min sin tocar ratón ni teclado, o bloquear o suspender el PC, reinicia la cuenta.
- **La semana**: barritas de los últimos 7 días (azul = hechos, gris = saltados). Si en una semana saltas al menos el 40 % de 6 o más descansos, te propone un intervalo más largo; si dices que no, no insiste en 7 días.
- **Abrir con Windows** (activo por defecto) la arranca al iniciar sesión, oculta en la bandeja.

Los ajustes y las estadísticas (60 días) se guardan en `%APPDATA%\Ulu`. Si vienes de cuando la app se llamaba «Descansa la Vista», la primera vez copia tus ajustes y estadísticas de la carpeta antigua (que no se toca) y quita su arranque con Windows.

## Desarrollo

- `npm test`: temporizador, ajustes, historial, sugerencias, «no molestar» y dibujo del búho.
- `VISTA_CAPTURA=<carpeta>`: recorre todas las pantallas con una semana de datos de ejemplo, guarda un PNG de cada una y se cierra (usa datos temporales y no toca el arranque con Windows). Con `VISTA_CAPTURA_SALTOS=1` los datos tienen muchos saltados, para ver la sugerencia.
- `npm run empaquetar`: pasa los tests, dibuja el icono (`build/icono.ico`) y crea `release/Ulu-<versión>-Setup.exe`. Instala solo para tu usuario, sin pedir administrador, con accesos directos en el menú Inicio y el escritorio, y abre la app al acabar. Al desinstalar quita el arranque con Windows pero conserva tus ajustes. No está firmado, así que SmartScreen avisará la primera vez. El `.exe` es el de Electron sin tocar (sin asar ni edición de recursos) para que Smart App Control no lo bloquee.
- `npm run web`: la web de descarga en http://localhost:4321.
- Si lanzas Electron desde la terminal de VS Code, quita antes `ELECTRON_RUN_AS_NODE`, que la mete VS Code y hace que Electron arranque como Node.
