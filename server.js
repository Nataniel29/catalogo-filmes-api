// ============================================================
// Avaliacao Final - API REST de Catalogo de Filmes
// ============================================================

// Importar bibliotecas
require("dotenv").config();

const express = require("express");
const mysql = require("mysql2/promise");

// Criar app Express
const app = express();

// Permitir receber JSON no body
app.use(express.json());

// Configurar porta
const PORT = process.env.PORT || 3000;

// Criar pool de ligacao ao MySQL
const pool = mysql.createPool({
  host: process.env.DATABASE_HOST,
  port: process.env.DATABASE_PORT,
  user: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Generos permitidos
const generosValidos = [
  "acao",
  "comedia",
  "drama",
  "terror",
  "ficcao",
  "documentario",
  "animacao",
  "outro"
];

// Tipos permitidos
const tiposValidos = ["filme"];

// Converter o campo visto de 0/1 para false/true
function formatarFilme(filme) {
  return {
    ...filme,
    visto: Boolean(filme.visto)
  };
}

// Validar ID
function validarId(id) {
  const numero = Number(id);
  return Number.isInteger(numero) && numero > 0;
}

// Validar dados do filme
function validarFilme(dados) {
  const anoAtual = new Date().getFullYear();

  const {titulo, realizador, genero, ano, tipo, avaliacao, visto} = dados;

  if (!titulo || typeof titulo !== "string" || titulo.trim().length < 2) {
    return "O titulo é obrigatório e deve ter pelo menos 2 caracteres.";
  }

  if (!realizador || typeof realizador !== "string" || realizador.trim().length === 0) {
    return "O realizador é obrigatório.";
  }

  if (!genero || typeof genero !== "string" || !generosValidos.includes(genero)) {
    return "O gênero é obrigatório e deve ser um dos gêneros válidos.";
  }

  if (!ano || !Number.isInteger(Number(ano)) || Number(ano) < 1900 || Number(ano) > anoAtual) {
    return `O ano e obrigatorio e deve estar entre 1900 e ${anoAtual}.`;
  }

  if (!tipo || typeof tipo !== "string" || !tiposValidos.includes(tipo)) {
    return "O tipo é obrigatório e deve ser filme.";
  }

  if (
    avaliacao !== undefined && avaliacao !== null &&
    (!Number.isInteger(Number(avaliacao)) || Number(avaliacao) < 1 || Number(avaliacao) > 5)
  ) {
    return "A avaliação deve estar entre 1 e 5.";
  }

  if (visto !== undefined && typeof visto !== "boolean") {
    return "O campo visto deve ser true ou false.";
  }

  return null;
}

// Procurar filme por ID
async function procurarFilmePorId(id) {
  const [rows] = await pool.query(
    "SELECT * FROM filmes WHERE id = ?",
    [id]
  );

  if (rows.length === 0) {
    return null;
  }

  return formatarFilme(rows[0]);
}

// ============================================================
// GET /api/estado
// Testar se a API esta ativa
// ============================================================

app.get("/api/estado", (req, res) => {
  res.status(200).json({
    mensagem: "API ativa"
  });
});

// ============================================================
// GET /api/filmes
// Listar todos os filmes
// ============================================================

app.get("/api/filmes", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT * FROM filmes ORDER BY id ASC"
    );

    const filmes = rows.map(formatarFilme);

    res.status(200).json(filmes);
  } catch (erro) {
    console.error(erro);

    res.status(500).json({
      erro: "Erro interno do servidor."
    });
  }
});

// ============================================================
// GET /api/filmes/:id
// Obter filme por ID
// ============================================================

app.get("/api/filmes/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!validarId(id)) {
      return res.status(400).json({
        erro: "ID inválido."
      });
    }

    const filme = await procurarFilmePorId(id);

    if (!filme) {
      return res.status(404).json({
        erro: "Filme não encontrado."
      });
    }

    res.status(200).json(filme);
  } catch (erro) {
    console.error(erro);

    res.status(500).json({
      erro: "Erro interno do servidor."
    });
  }
});

// ============================================================
// POST /api/filmes
// Criar novo filme
// ============================================================

app.post("/api/filmes", async (req, res) => {
  try {
    const erroValidacao = validarFilme(req.body);

    if (erroValidacao) {
      return res.status(400).json({
        erro: erroValidacao
      });
    }

    const {titulo, realizador, genero, ano, tipo, avaliacao, visto} = req.body;
    const avaliacaoFinal = avaliacao === undefined ? null : avaliacao;
    const vistoFinal = visto === undefined ? false : visto;

    const [resultado] = await pool.query(
      `INSERT INTO filmes 
      (titulo, realizador, genero, ano, tipo, avaliacao, visto)
      VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        titulo.trim(),
        realizador.trim(),
        genero,
        Number(ano),
        tipo,
        avaliacaoFinal,
        vistoFinal
      ]
    );

    const filmeCriado = await procurarFilmePorId(resultado.insertId);

    res.status(201).json(filmeCriado);
  } catch (erro) {
    console.error(erro);

    res.status(500).json({
      erro: "Erro interno do servidor."
    });
  }
});

// ============================================================
// PUT /api/filmes/:id
// Atualizar filme completo
// ============================================================

app.put("/api/filmes/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!validarId(id)) {
      return res.status(400).json({
        erro: "ID inválido."
      });
    }

    const filmeExiste = await procurarFilmePorId(id);

    if (!filmeExiste) {
      return res.status(404).json({
        erro: "Filme não encontrado."
      });
    }

    const erroValidacao = validarFilme(req.body);

    if (erroValidacao) {
      return res.status(400).json({
        erro: erroValidacao
      });
    }

    const {titulo, realizador, genero, ano, tipo, avaliacao, visto} = req.body;
    const avaliacaoFinal = avaliacao === undefined ? null : avaliacao;
    const vistoFinal = visto === undefined ? false : visto;

    await pool.query(
      `UPDATE filmes 
       SET titulo = ?, realizador = ?, genero = ?, ano = ?, tipo = ?, avaliacao = ?, visto = ?
       WHERE id = ?`,
      [
        titulo.trim(),
        realizador.trim(),
        genero,
        Number(ano),
        tipo,
        avaliacaoFinal,
        vistoFinal,
        id
      ]
    );

    const filmeAtualizado = await procurarFilmePorId(id);

    res.status(200).json(filmeAtualizado);
  } catch (erro) {
    console.error(erro);

    res.status(500).json({
      erro: "Erro interno do servidor."
    });
  }
});

// ============================================================
// PATCH /api/filmes/:id/visto
// Alternar o estado visto
// ============================================================

app.patch("/api/filmes/:id/visto", async (req, res) => {
  try {
    const { id } = req.params;

    if (!validarId(id)) {
      return res.status(400).json({
        erro: "ID inválido."
      });
    }

    const filme = await procurarFilmePorId(id);

    if (!filme) {
      return res.status(404).json({
        erro: "Filme não encontrado."
      });
    }

    const novoVisto = !filme.visto;

    await pool.query(
      "UPDATE filmes SET visto = ? WHERE id = ?",
      [novoVisto, id]
    );

    const filmeAtualizado = await procurarFilmePorId(id);

    res.status(200).json(filmeAtualizado);
  } catch (erro) {
    console.error(erro);

    res.status(500).json({
      erro: "Erro interno do servidor."
    });
  }
});

// ============================================================
// DELETE /api/filmes/:id
// Apagar filme
// ============================================================

app.delete("/api/filmes/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!validarId(id)) {
      return res.status(400).json({
        erro: "ID inválido."
      });
    }

    const filme = await procurarFilmePorId(id);

    if (!filme) {
      return res.status(404).json({
        erro: "Filme não encontrado."
      });
    }

    await pool.query(
      "DELETE FROM filmes WHERE id = ?",
      [id]
    );

    res.status(204).send();
  } catch (erro) {
    console.error(erro);

    res.status(500).json({
      erro: "Erro interno do servidor."
    });
  }
});

// ============================================================
// Rota para endpoint inexistente
// ============================================================

app.use((req, res) => {
  res.status(404).json({
    erro: "Endpoint não encontrado."
  });
});

// ============================================================
// Arrancar servidor
// ============================================================

app.listen(PORT, () => {
  console.log(`Servidor a correr em http://localhost:${PORT}`);
});