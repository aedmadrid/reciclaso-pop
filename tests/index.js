// Compatibilidad: `node --test tests/` con Node 22, que no expande
// directorios. Node 24+ descubre los `*.test.mjs` directamente.
import "./apiUrl.test.mjs";
import "./karma.test.mjs";
import "./title.test.mjs";
