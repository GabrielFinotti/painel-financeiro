import { migrate } from "../src/server/models/database";

migrate();
console.log("Migrations aplicadas.");
