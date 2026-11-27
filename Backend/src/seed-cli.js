import { openDatabase } from "./db.js";

const db = openDatabase();
db.close();
console.log("Listo. Si ya había cuentas, no se borró nada.");
console.log("Para empezar de cero, elimina la carpeta Backend/data y vuelve a ejecutar.");
