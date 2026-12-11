# Baráx

> Mil luces para una misma montaña.

La tribu Baráx rifa 1000 boletas para construir una **cancha donde los niños de una comunidad de Medellín puedan jugar**.

Landing y sistema de la rifa social de **Baráx**: 1000 boletas de $20.000 para una comunidad de Medellín.

Cada boleta es una luz en la montaña del inicio. Cuando una compra se confirma, su luz se enciende de verdad en la página. En medio está la cancha: sus cuatro reflectores se prenden al 25 %, 50 %, 75 % y 100 % de la meta.

---

## Qué incluye

| | |
|---|---|
| **Landing** | Hero con una montaña viva (canvas) de 1000 luces conectadas a las ventas reales, manifiesto que se ilumina con el scroll, causa, premio con cuenta regresiva, pasos y preguntas frecuentes. |
| **Participación** | Proceso en 3 pasos: cantidad → datos → pago y comprobante. Los números se asignan **al azar** (aleatoriedad criptográfica) entre los disponibles, del `000` al `999`. |
| **Revelación** | Los números aparecen girando como rodillos, con confeti de luz. |
| **Viralidad** | Cada persona recibe su enlace propio (`/r/CODIGO`), un mensaje listo para WhatsApp y una **historia de Instagram** (1080×1920) generada con sus números. |
| **Meta en vivo** | Dinero reunido, barra de progreso y el mapa de las 1000 boletas (encendidas, en verificación, disponibles). |
| **Muro de gratitud** | Nombres en movimiento, mensajes para la comunidad y el ranking de quienes más luz han contagiado con su enlace. |
| **Mi boleta** | Consulta por celular. |
| **Panel `/admin`** | Entrada con usuario y clave. Ver comprobantes, aprobar o rechazar (al rechazar, los números se liberan), avisar por WhatsApp y exportar a CSV. La administración crea cuentas para el equipo de verificación y cada compra registra quién la revisó. |
| **Compartir** | Al subir el comprobante, y luego en *Mi boleta* cuando la luz se enciende, la persona comparte una historia (Instagram / WhatsApp) con su enlace para que alguien más se sume. |

## Tecnología (mínimos recursos)

- **Node.js 22+** con Express. Solo 2 dependencias: `express` y `multer`.
- **SQLite nativo de Node** (`node:sqlite`): sin servidor de base de datos.
- Frontend en HTML, CSS y JS puro: sin frameworks ni proceso de compilación.
- Todo corre en **un solo servicio** de Railway con un volumen pequeño.

```
barax/
├── server.js            → servidor y API
├── src/db.js            → base de datos y asignación aleatoria
├── config/rifa.json     → ✏️  TODOS los textos y datos editables
├── views/admin.html     → panel de administración (requiere sesión)
├── views/entrar.html    → entrada al panel
├── public/
│   ├── index.html       → la landing
│   ├── css/styles.css
│   ├── js/montana.js    → la montaña de 1000 luces
│   ├── js/main.js       → animaciones, meta y muro
│   ├── js/participa.js  → compra, revelación e historia
│   └── img/
└── railway.json
```

## ✏️ Antes de publicar: completa `config/rifa.json`

Ahí están, entre corchetes, los datos por completar:

- Nombre, lugar y descripción de la comunidad
- A dónde va el dinero (con porcentajes)
- El premio
- Fecha del sorteo, lotería y **número de autorización**
- Cuentas de pago (Nequi, Bancolombia, Bre-B)
- WhatsApp, Instagram y correo

> **Importante:** en Colombia una rifa necesita autorización antes de vender boletas (Ley 643 de 2001). Según su alcance, la da la entidad territorial o Coljuegos. Ponemos el número de autorización en la página porque genera confianza.

## Correr en local

```bash
npm install
```

```bash
ADMIN_PASSWORD=una-clave npm start
```

Abre `http://localhost:3000`. El panel está en `http://localhost:3000/admin` (usuario `admin`).
Los datos se guardan en la carpeta `data/`, que no se sube a Git.

## Desplegar en Railway

1. En [railway.com](https://railway.com): **New Project → Deploy from GitHub repo** → elige `Barax`.
2. En el servicio, **Variables**:
   - `ADMIN_PASSWORD` → una clave fuerte
   - `ADMIN_USER` → opcional (por defecto `admin`)
   - `DATA_DIR` → `/data`
3. **Clic derecho sobre el servicio → Attach Volume** y móntalo en `/data`. Ahí viven la base de datos y los comprobantes: sin volumen se borrarían en cada despliegue.
4. **Settings → Networking → Generate Domain**. Te da un dominio gratuito `*.up.railway.app`.

## Cómo se maneja el día a día

1. Una persona transfiere, sube el comprobante y recibe sus números. Quedan **reservados** y "en verificación".
2. Desde `/admin`, alguien del equipo (con su propia cuenta, creada en **Equipo**) revisa el comprobante contra la cuenta y **aprueba**. La luz se enciende en la montaña y en el mapa.
3. Si el pago no aparece, se **rechaza**: los números quedan libres para alguien más. El botón de WhatsApp en el panel permite escribirle a la persona antes.
4. Al final, **Descargar CSV** da el listado completo para el sorteo.

---

Hecho con amor, no con prisa.
