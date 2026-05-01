import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import path from "path";
import { NotificationEvent, dispararNotificacao, notificarCompra, notificarVenda, notificarVendedoresSobreAprovacao } from './services/backendNotificationService';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// Verification Storage (In-memory)
interface VerificationData {
  code: string;
  expires: number;
  attempts: number;
  requestsInLastHour: number[];
}

const verifications: Record<string, VerificationData> = {};

// API Routes
app.post("/api/verificar/enviar", async (req, res) => {
  const { telefone } = req.body;
  if (!telefone) return res.status(400).json({ sucesso: false, mensagem: "Número de telefone é obrigatório." });

  const now = Date.now();
  const oneHourAgo = now - 3600000;

  // Initialize or cleanup old requests
  if (!verifications[telefone]) {
    verifications[telefone] = { code: "", expires: 0, attempts: 0, requestsInLastHour: [] };
  }

  // Rate limiting: max 3 requests per hour
  verifications[telefone].requestsInLastHour = verifications[telefone].requestsInLastHour.filter(t => t > oneHourAgo);
  if (verifications[telefone].requestsInLastHour.length >= 3) {
    return res.status(429).json({ sucesso: false, mensagem: "Limite de 3 pedidos por hora atingido. Tente mais tarde." });
  }

  // Generate 6-digit code
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expires = now + 5 * 60000; // 5 minutes

  verifications[telefone].code = code;
  verifications[telefone].expires = expires;
  verifications[telefone].attempts = 0;
  verifications[telefone].requestsInLastHour.push(now);

  const message = encodeURIComponent(`Olá! Seu código de verificação para o Prime X é: ${code}. Este código expira em 5 minutos.`);
  const link_whatsapp = `https://wa.me/${telefone.replace(/\D/g, '')}?text=${message}`;

  console.log(`[DEBUG] OTP para ${telefone}: ${code}`);

  // Disparar notificação multicanal para o código de verificação
  // Nota: Aqui passamos os dados necessários para o serviço de backend
  dispararNotificacao(NotificationEvent.CODIGO_VERIFICACAO, {
    userId: telefone, // Usamos o telefone como ID temporário se não houver usuário logado
    userPhone: telefone,
    verificationCode: code
  }).catch(err => console.error('Erro ao disparar notificação de código:', err));

  res.json({ 
    sucesso: true, 
    codigo: process.env.NODE_ENV === 'production' ? undefined : code, // Only expose in dev
    link_whatsapp 
  });
});

app.post("/api/verificar/confirmar", async (req, res) => {
  const { telefone, codigo } = req.body;
  if (!telefone || !codigo) return res.status(400).json({ sucesso: false, mensagem: "Telefone e código são obrigatórios." });

  const verification = verifications[telefone];

  if (!verification || !verification.code) {
    return res.status(404).json({ sucesso: false, mensagem: "Nenhuma verificação pendente para este número." });
  }

  // Security: Max 5 attempts
  if (verification.attempts >= 5) {
    return res.status(403).json({ sucesso: false, mensagem: "Limite de tentativas excedido. Peça um novo código." });
  }

  // Expiration check
  if (Date.now() > verification.expires) {
    return res.status(400).json({ sucesso: false, mensagem: "Código expirado. Peça um novo código." });
  }

  // Code comparison
  if (verification.code === codigo) {
    // Clear verification data after success
    delete verifications[telefone];
    res.json({ sucesso: true, mensagem: "Número verificado com sucesso" });
  } else {
    verification.attempts += 1;
    res.status(400).json({ sucesso: false, mensagem: `Código incorreto. Tentativas: ${verification.attempts}/5` });
  }
});

// Rate limiting for notifications
const notificationRateLimits: Record<string, number[]> = {};

// Endpoint Genérico de Notificação (Protegido por API Key ou similar em produção)
app.post("/api/notificar", async (req, res) => {
  const { event, data } = req.body;
  
  if (!event || !data || !data.userId) {
    return res.status(400).json({ sucesso: false, mensagem: "Evento e dados do usuário são obrigatórios." });
  }

  // Anti-spam: Max 10 notifications per minute per user
  const now = Date.now();
  const oneMinuteAgo = now - 60000;
  if (!notificationRateLimits[data.userId]) {
    notificationRateLimits[data.userId] = [];
  }
  notificationRateLimits[data.userId] = notificationRateLimits[data.userId].filter(t => t > oneMinuteAgo);
  
  if (notificationRateLimits[data.userId].length >= 10) {
    return res.status(429).json({ sucesso: false, mensagem: "Limite de notificações atingido. Tente novamente em breve." });
  }
  notificationRateLimits[data.userId].push(now);

  try {
    let results;
    if (event === NotificationEvent.PAGAMENTO_PENDENTE || event === NotificationEvent.PRODUTO_COMPRADO) {
      results = await notificarCompra(data);
    } else if (event === NotificationEvent.PAGAMENTO_APROVADO) {
      results = await notificarVenda(data);
    } else if (event === NotificationEvent.PRODUTO_APROVADO) {
      results = await notificarVendedoresSobreAprovacao(data);
    } else {
      results = await dispararNotificacao(event as NotificationEvent, data);
    }
    res.json({ sucesso: true, results });
  } catch (error) {
    console.error('Erro ao processar notificação via API:', error);
    res.status(500).json({ sucesso: false, mensagem: "Erro interno ao processar notificação." });
  }
});

// Price Validation Logic (Backend Security)
const REGIONAL_ADJUSTMENTS: Record<string, number> = {
  'MZ': 0.9,
  'BR': 1.0,
  'US': 1.2,
  'DEFAULT': 1.0
};

app.post("/api/checkout/validar-preco", async (req, res) => {
  const { items, countryCode, totalInformado } = req.body;
  
  if (!items || !countryCode) {
    return res.status(400).json({ sucesso: false, mensagem: "Dados incompletos para validação." });
  }

  // Em produção, buscaríamos os preços reais do banco de dados (Firestore)
  // Aqui simulamos a validação
  let totalCalculadoUSD = 0;
  const adjustment = REGIONAL_ADJUSTMENTS[countryCode] || REGIONAL_ADJUSTMENTS['DEFAULT'];

  items.forEach((item: any) => {
    // Simulamos que o preço base está correto
    totalCalculadoUSD += (item.price * adjustment) * item.quantity;
  });

  // Margem de erro para arredondamento
  const diff = Math.abs(totalCalculadoUSD - totalInformado);
  if (diff > 0.01) {
    console.warn(`[SECURITY] Tentativa de manipulação de preço detectada! Esperado: ${totalCalculadoUSD}, Recebido: ${totalInformado}`);
    // Em produção, bloquearíamos o checkout
    // return res.status(400).json({ sucesso: false, mensagem: "Divergência de preço detectada." });
  }

  res.json({ sucesso: true, totalValidado: totalCalculadoUSD });
});

// Vite Middleware
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
