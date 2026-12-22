# Punto Entrenamiento y Salud

Sitio web del gimnasio Punto Entrenamiento y Salud, de Las Varillas, Córdoba. Next.js (App Router), TypeScript y Tailwind CSS, con render estático.

## Comandos

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # build de producción (el sitio es estático; /novedades se regenera cada 60 s, y con el panel configurado también las demás páginas)
npm run lint
npm test         # vitest: estado en vivo, horarios de cada profe, precio por clase, SEO y metadata de las páginas
```

## Dónde se cambia cada cosa

- **Datos del gimnasio** (horarios, profes, dirección, teléfono, preguntas): solo en `src/data/site.ts`; los precios, en `content/precios.json`. Todo lo demás (precio por clase, horario general, horarios de cada profe, JSON-LD, respuestas del FAQ) se calcula desde ahí.
- **Un dato en `null`** oculta lo que depende de él (frase y pregunta de cada profe, horas tranquilas, referencia para llegar, Facebook). Al completarlo, aparece solo.
- **Instagram y ficha de Google Maps**: `negocio.redes` y `negocio.mapa` en `src/data/site.ts`. La ficha (link corto y coordenadas del pin) sale en el botón "Cómo llegar" de `/contacto` y en `hasMap` y `geo` del JSON-LD.
- **Novedades** (`/novedades`): una por archivo en `content/novedades/`, con `titulo`, `fecha` (fecha y hora de publicación, `YYYY-MM-DDTHH:mm`, **hora de Argentina**), `texto`, `foto` opcional y `tamano` de la foto (`chica`, `mediana` —la de siempre si falta— o `grande`: un tercio, dos tercios o todo el ancho de la columna; una foto más chica que eso se estira y puede verse algo blanda). Se cargan desde el panel de socios y profes (ver "Precios y novedades desde el panel"); los archivos de `content/` son el respaldo. El texto es plano: una línea en blanco separa párrafos y un salto simple queda como salto. La foto va a color y entera, con su proporción real, en `public/fotos/novedades/<novedad>/foto.<ext>`: `.jpg`, `.jpeg`, `.png`, `.webp` o `.avif` (un HEIC del iPhone no se muestra: se avisa en el build y la novedad sale sin foto). `npm test` revisa fechas, campos y fotos. Se muestran de la más nueva a la más vieja, solo las que ya llegaron a su hora. Los textos fijos de la página están en `content/paginas/novedades.json`.
  - **Programadas**: si la fecha y hora todavía no llegaron, la novedad queda en cola y aparece sola a esa hora, sin que nadie publique (para cancelarla, se borra). La hora se interpreta como Argentina (UTC-3, sin horario de verano) aunque el servidor corra en UTC. `/novedades` es la única ruta que se regenera sola (`revalidate = 60`): la novedad aparece hasta ~1 minuto después de su hora, con la primera visita que llegue pasado ese minuto. Mientras está en cola, ni su texto ni su foto salen en el HTML del sitio.
  - **Cómo llega el dato a Vercel**: `scripts/generar-novedades.mjs` corre antes de `build`, `dev` y `test` (`pre*` en `package.json`), lee `content/novedades/`, mide cada foto con sharp y escribe `src/data/novedades.generada.json` (ignorado por git). La página lo importa, así que viaja dentro de la función que la regenera (solo texto y tamaños: las fotos se sirven desde `public/`, no pesan en la función). Lo de `content/` entra con cada deploy; la regeneración muestra a su hora las ya cargadas y, con el panel configurado, trae las nuevas sin deploy. En `npm run dev` se lee `content/novedades/` en el momento.
- **Textos de las páginas**: `content/paginas/*.json`. Se editan a mano y el sitio los toma al compilar.
- **Dominio**: `https://puntoentrena.com`, fijo en `src/lib/seo.ts` (la variable de entorno `NEXT_PUBLIC_SITE_URL` lo pisa si hace falta). Esa URL sale en canonical, `og:url`, `og:image`, `twitter:image`, sitemap, robots y JSON-LD, también en local y en los deploys de preview.
- **Botón "Iniciar sesión"**: lleva al panel de socios y profes (otra aplicación). Se activa con la variable de entorno `NEXT_PUBLIC_PANEL_URL`, la URL base del panel sin `/login` (por ejemplo `https://gestion.puntoentrena.com`). Con ella, "Iniciar sesión" es el botón destacado de la cabecera (en el celular, al lado de "Menú") y "Contacto" pasa a ser un link más. Sin la variable, o si no es una URL http(s) válida, el botón no se dibuja. El valor queda fijo al compilar: después de cargarla en Vercel hay que volver a publicar.
- **Precios y novedades desde el panel**: con `NEXT_PUBLIC_PANEL_URL` cargada, el sitio los pide a `<panel>/api/publico/precios` y `/novedades` (desde el servidor, revalidando cada 60 s) y las fotos de las novedades salen de `<panel>/api/publico/fotos/`. Todo lo derivado de los precios usa el mismo dato. Si el panel falla (caído, error, redirección, datos incompletos) con el sitio ya publicado, cada página sigue mostrando lo último bueno y se vuelve a intentar; `content/` se usa solo al compilar con el panel caído (el build no depende de él) o sin la variable. Sin la variable, todo sale de `content/`. Código en `src/lib/datos.ts`.
- **`/panel`**: el panel viejo ya no existe. Con la variable cargada, `/panel` redirige (temporal) a `<panel>/pagina_web`; sin ella da 404.
- **Video del hero**: subir a `public/video/` los cuatro archivos `hero-1080.webm`, `hero-1080.mp4`, `hero-720.webm` y `hero-720.mp4`. Hasta que estén los cuatro, el hero muestra la foto de la planta baja; esa misma foto es el poster del video. Las specs de exportación están en `src/components/HeroVideo.tsx`.
- **Fotos**: cada `Foto` marca el lugar y la descripción de una foto a reemplazar. Para cambiar una foto, reemplazar el archivo de `public/fotos/` con el mismo nombre y volver a publicar. Quien ya la vio puede seguir viendo la anterior hasta 31 días (caché de imágenes); si es urgente, se purga desde el panel de Vercel.
- **Tokens de diseño**: `src/app/estilos/tokens.css` (componentes, base y movimiento en la misma carpeta; `src/app/globals.css` los importa).

## Publicar en Vercel

1. Importar el repositorio en Vercel. Next.js se detecta solo, sin comandos personalizados.
2. En Settings → Domains, `puntoentrena.com` como dominio principal y `www.puntoentrena.com` redirigiendo a él.
3. Cada push a `master` publica. El build de Vercel no corre lint ni tests: correr `npm run lint` y `npm test` antes de subir.
