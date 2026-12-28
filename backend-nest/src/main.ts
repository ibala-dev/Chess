import "dotenv/config";
import "reflect-metadata";
import { createApp } from "./app.setup.js";

const app = await createApp();
const port = Number(process.env.PORT) || 8080;
await app.listen(port, "0.0.0.0");
console.log(`server on ${port}`);
