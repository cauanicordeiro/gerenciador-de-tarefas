// Wrapper de deploy (alwaysdata): a hospedagem entrega o caminho completo
// (ex.: /tarefas/tasks), então a API é montada sob o prefixo do site.
// Uso: BASE_PATH=/tarefas node deploy-wrapper.cjs
const express = require('express');
const { app } = require('./dist/src/app.js');

const prefix = process.env.BASE_PATH || '/tarefas';
const port = Number(process.env.PORT || 3333);

const outer = express();
outer.use(prefix, app);
outer.listen(port, () => {
  console.log(`Gerenciador de Tarefas API ouvindo na porta ${port} sob o prefixo ${prefix}`);
});
