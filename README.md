# Descansa la Vista

App de bandeja para Windows que te avisa para descansar la vista con la regla
**20-20-20**: cada 20 minutos, mira algo a más de 6 metros durante 20 segundos.

## Uso

```
npm install
npm start
```

- Cerrar la ventana no cierra la app: sigue en la bandeja (el búho azul). Para salir, clic derecho en el búho → **Salir**.
- **Abrir con Windows** (activo por defecto) la arranca al iniciar sesión, oculta en la bandeja.
- **Detectar si me voy**: si no tocas ratón ni teclado durante 5 min, o bloqueas o suspendes el PC, la cuenta vuelve a empezar.
- El aviso empieza con **5 s de preparación** para que llegues a la ventana y después cuenta el descanso.
- En el aviso: **+5 min** lo pospone y **Saltar** (o `Esc`) lo descarta. Durante el primer segundo y medio ignora los clics, para que no lo saltes sin querer si estabas haciendo clic justo cuando apareció.
- **Tamaño**: *Móvil* (ventana estrecha) o *Pantalla completa*. Se cambia en Ajustes o con el botón de las cuatro esquinas en la barra. En pantalla completa, el aviso tapa todo el monitor donde está el ratón, barra de tareas incluida.

Los ajustes y las estadísticas del día se guardan en `%APPDATA%\Descansa la Vista`.

## Desarrollo

- `npm test`: tests del temporizador y del saneado de ajustes.
- `VISTA_CAPTURA=<carpeta>`: recorre todas las pantallas, guarda un PNG de cada una y se cierra (usa datos temporales y no toca el arranque con Windows).
- Si lanzas Electron desde la terminal de VS Code, quita antes `ELECTRON_RUN_AS_NODE`, que la mete VS Code y hace que Electron arranque como Node.
