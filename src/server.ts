import { app } from "./app";
import { env } from "./env";

app.listen(env.PORT, () => {
  console.log(`🚀 gerenciador-de-tarefas rodando em http://localhost:${env.PORT}`);
});
