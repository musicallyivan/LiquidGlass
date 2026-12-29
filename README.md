# LiquidGlass

Tema de cristal líquido para Spicetify. [Ver la web](https://musicallyivan.github.io/LiquidGlass/)

![Inicio](docs/img/inicio.jpg)

- Reproductor con refracción y reflejo que sigue al ratón
- Fondo con la carátula que suena y color de acento a juego
- Pantalla completa propia con letra sincronizada
- Dos esquemas: Grafito y Rosa

![Pantalla completa](docs/img/letra.jpg)

## Instalación

**Marketplace:** busca `LiquidGlass` en la pestaña Themes y pulsa instalar.

**Manual:** copia `user.css`, `color.ini` y `theme.js` en una carpeta `LiquidGlass` dentro de `Themes`
(Windows `%appdata%\spicetify\Themes\`, macOS y Linux `~/.config/spicetify/Themes/`) y ejecuta:

    spicetify config current_theme LiquidGlass color_scheme Grafito
    spicetify config inject_css 1 replace_colors 1 inject_theme_js 1
    spicetify apply
