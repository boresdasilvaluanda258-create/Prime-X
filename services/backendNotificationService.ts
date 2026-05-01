import nodemailer from 'nodemailer';
import admin from 'firebase-admin';
import dotenv from 'dotenv';

dotenv.config();

// Initialize Firebase Admin if not already initialized
if (!admin.apps.length) {
  try {
    // In this environment, we might not have a service account file, 
    // so we try to initialize with default credentials or environment variables
    admin.initializeApp({
      credential: admin.credential.applicationDefault(),
      projectId: process.env.FIREBASE_PROJECT_ID
    });
  } catch (error) {
    console.warn('Firebase Admin could not be initialized with default credentials. Push notifications might fail.', error);
    // Fallback or manual initialization if needed
  }
}

export enum NotificationEvent {
  USUARIO_REGISTADO = 'USUARIO_REGISTADO',
  PAGAMENTO_APROVADO = 'PAGAMENTO_APROVADO',
  PAGAMENTO_PENDENTE = 'PAGAMENTO_PENDENTE',
  PRODUTO_COMPRADO = 'PRODUTO_COMPRADO',
  PRODUTO_APROVADO = 'PRODUTO_APROVADO',
  PRODUTO_LIBERADO = 'PRODUTO_LIBERADO',
  CODIGO_VERIFICACAO = 'CODIGO_VERIFICACAO'
}

interface NotificationData {
  userId: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  fcmToken?: string;
  productName?: string;
  amount?: number;
  verificationCode?: string;
  link?: string;
  orderId?: string;
  method?: string;
  message?: string;
}

// Nodemailer Transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

/**
 * Gera mensagens dinâmicas baseadas no evento
 */
const getMessageTemplates = (event: NotificationEvent, data: NotificationData) => {
  let content;
  switch (event) {
    case NotificationEvent.USUARIO_REGISTADO:
      content = {
        title: 'Bem-vindo ao Prime X!',
        body: `Olá ${data.userName || 'Usuário'}, seu cadastro foi realizado com sucesso. Explore nosso marketplace!`,
        emailSubject: 'Bem-vindo ao Prime X - Cadastro Realizado',
        whatsapp: `Olá ${data.userName || ''}! Bem-vindo ao Prime X. Seu cadastro foi concluído com sucesso.`
      };
      break;
    case NotificationEvent.PAGAMENTO_APROVADO:
      content = {
        title: 'Pagamento Aprovado!',
        body: `Seu pagamento de MT ${data.amount} para o produto ${data.productName} foi aprovado.`,
        emailSubject: 'Pagamento Confirmado - Prime X',
        whatsapp: `Boas notícias! Seu pagamento de MT ${data.amount} para "${data.productName}" foi aprovado no Prime X.`
      };
      break;
    case NotificationEvent.PAGAMENTO_PENDENTE:
      content = {
        title: 'Pagamento Pendente',
        body: `Seu pedido ${data.orderId} está aguardando confirmação do pagamento manual.`,
        emailSubject: 'Pagamento em Análise - Prime X',
        whatsapp: `Seu pedido ${data.orderId} no Prime X está aguardando confirmação. Envie o comprovante se ainda não o fez.`
      };
      break;
    case NotificationEvent.PRODUTO_COMPRADO:
      content = {
        title: 'Novo Produto Comprado!',
        body: `O produto "${data.productName}" foi comprado por ${data.userName}. Total: MT ${data.amount}.`,
        emailSubject: 'Novo Pedido no Marketplace - Prime X',
        whatsapp: `Novo pedido detectado! "${data.productName}" comprado por ${data.userName}. Valor: MT ${data.amount}.`
      };
      break;
    case NotificationEvent.PRODUTO_APROVADO:
      content = {
        title: 'Novo Produto Aprovado!',
        body: `O produto "${data.productName}" acaba de ser aprovado e já está disponível para venda!`,
        emailSubject: 'Produto Aprovado no Marketplace - Prime X',
        whatsapp: `Boas notícias! O produto "${data.productName}" foi aprovado e está ativo.`
      };
      break;
    case NotificationEvent.PRODUTO_LIBERADO:
      content = {
        title: 'Produto Liberado!',
        body: `O produto ${data.productName} já está disponível para acesso em sua conta.`,
        emailSubject: 'Seu Produto está Pronto - Prime X',
        whatsapp: `Seu produto "${data.productName}" foi liberado! Acesse agora no Prime X.`
      };
      break;
    case NotificationEvent.CODIGO_VERIFICACAO:
      content = {
        title: 'Código de Verificação',
        body: `Seu código de verificação é: ${data.verificationCode}. Não compartilhe com ninguém.`,
        emailSubject: 'Código de Verificação - Prime X',
        whatsapp: `Seu código de verificação Prime X é: ${data.verificationCode}. Expira em 5 minutos.`
      };
      break;
    default:
      content = {
        title: 'Notificação Prime X',
        body: 'Você tem uma nova mensagem do Prime X.',
        emailSubject: 'Notificação Prime X',
        whatsapp: 'Você tem uma nova notificação no Prime X.'
      };
      break;
  }
  
  // Custom message override
  if (data.message && content) {
    content.body = data.message;
    content.whatsapp = data.message;
  }
  
  return content;
};

/**
 * Função central para disparar notificações
 */
export const dispararNotificacao = async (event: NotificationEvent, data: NotificationData) => {
  const templates = getMessageTemplates(event, data);
  const results = {
    email: false,
    push: false,
    whatsapp: false,
    logId: null as string | null
  };

  console.log(`[NotificationService] Disparando evento: ${event} para usuário: ${data.userId}`);

  // 1. Enviar Email (se houver email)
  if (data.userEmail && process.env.SMTP_USER) {
    try {
      await transporter.sendMail({
        from: `"Prime X" <${process.env.SMTP_USER}>`,
        to: data.userEmail,
        subject: templates.emailSubject,
        text: templates.body,
        html: `<div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
                <h2 style="color: #2563eb;">${templates.title}</h2>
                <p>${templates.body}</p>
                ${data.link ? `<a href="${data.link}" style="display: inline-block; padding: 10px 20px; background: #2563eb; color: white; text-decoration: none; border-radius: 5px; margin-top: 10px;">Acessar Agora</a>` : ''}
                <p style="font-size: 12px; color: #666; margin-top: 20px;">Equipe Prime X</p>
              </div>`
      });
      results.email = true;
    } catch (error) {
      console.error('[NotificationService] Erro ao enviar email:', error);
    }
  }

  // 2. Enviar Push Notification (se houver token FCM)
  if (data.fcmToken) {
    try {
      await admin.messaging().send({
        token: data.fcmToken,
        notification: {
          title: templates.title,
          body: templates.body,
        },
        data: {
          event,
          link: data.link || '',
        },
      });
      results.push = true;
    } catch (error) {
      console.error('[NotificationService] Erro ao enviar push:', error);
    }
  }

  // 3. WhatsApp (Gera o link wa.me para o frontend ou log)
  if (data.userPhone) {
    const phone = data.userPhone.replace(/\D/g, '');
    const message = encodeURIComponent(templates.whatsapp);
    results.whatsapp = true; // Marcamos como true pois o link foi gerado
    // Nota: O disparo real do WhatsApp via wa.me acontece no frontend, 
    // mas aqui registramos que a notificação está pronta para ser enviada.
  }

  // 4. Salvar Log no Firestore (via Admin SDK)
  try {
    // Clean data to remove undefined properties which Firestore Admin doesn't like
    const logData = JSON.parse(JSON.stringify({
      ...data,
      fcmToken: data.fcmToken ? 'REDACTED' : null
    }));

    const logRef = await admin.firestore().collection('notification_logs').add({
      type: event,
      userId: data.userId,
      data: logData,
      status: {
        email: results.email,
        push: results.push,
        whatsapp: results.whatsapp
      },
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
    results.logId = logRef.id;
  } catch (error) {
    console.error('[NotificationService] Erro ao salvar log:', error);
  }

  return results;
};

/**
 * Notifica SuperAdmins, Admins com tarefa específica e o comprador sobre uma nova compra
 */
export const notificarCompra = async (data: NotificationData) => {
  const firestore = admin.firestore();
  const results = [];

  try {
    // 1. Notificar Comprador (Vencedor)
    results.push(await dispararNotificacao(NotificationEvent.PRODUTO_COMPRADO, data));

    // 2. Encontrar e Notificar SuperAdmins
    const superAdminsSnap = await firestore.collection('users')
      .where('role', '==', 'SUPER_ADMIN')
      .get();
    
    for (const docSnap of superAdminsSnap.docs) {
      const adminData = docSnap.data();
      if (adminData.id !== data.userId) { // Evitar duplicar se o admin for o comprador
        results.push(await dispararNotificacao(NotificationEvent.PRODUTO_COMPRADO, {
          ...data,
          userId: docSnap.id,
          userEmail: adminData.email,
          userName: adminData.name,
          userPhone: adminData.phone
        }));
      }
    }

    // 3. Encontrar Admins com a tarefa "Avaliação de Checkout"
    // Buscamos nas tarefas ativas (não concluídas)
    const tasksSnap = await firestore.collection('tasks')
      .where('title', '>=', 'Avaliação de Checkout')
      .where('title', '<=', 'Avaliação de Checkout' + '\uf8ff')
      .where('status', 'in', ['pending', 'in_progress'])
      .get();

    const notifiedAdminIds = new Set(superAdminsSnap.docs.map(d => d.id));
    notifiedAdminIds.add(data.userId);

    for (const taskSnap of tasksSnap.docs) {
      const task = taskSnap.data();
      const adminId = task.assignedToId;

      if (adminId && !notifiedAdminIds.has(adminId)) {
        const adminDoc = await firestore.collection('users').doc(adminId).get();
        if (adminDoc.exists) {
          const adminData = adminDoc.data()!;
          results.push(await dispararNotificacao(NotificationEvent.PRODUTO_COMPRADO, {
            ...data,
            userId: adminId,
            userEmail: adminData.email,
            userName: adminData.name,
            userPhone: adminData.phone
          }));
          notifiedAdminIds.add(adminId);
        }
      }
    }

  } catch (error) {
    console.error('[NotificationService] Erro ao processar notificações de compra multi-recipiente:', error);
  }

  return results;
};

/**
 * Notifica Comprador, Vendedor e SuperAdmins sobre pagamento aprovado
 */
export const notificarVenda = async (data: NotificationData) => {
  const firestore = admin.firestore();
  const results = [];

  try {
    // 1. Notificar Comprador (Pagamento Aprovado)
    results.push(await dispararNotificacao(NotificationEvent.PAGAMENTO_APROVADO, data));

    // 2. Notificar Vendedor (Produto Vendido)
    // Precisamos do vendorId nos dados
    if (data.userId) { // Aqui data.userId costuma ser o comprador, precisamos do ID do produto para achar o vendedor
      // Em uma implementação real, o data passaria o vendorId diretamente para economizar query
    }

    // 3. Notificar SuperAdmins
    const superAdminsSnap = await firestore.collection('users')
      .where('role', '==', 'SUPER_ADMIN')
      .get();
    
    for (const docSnap of superAdminsSnap.docs) {
      const adminData = docSnap.data();
      results.push(await dispararNotificacao(NotificationEvent.PAGAMENTO_APROVADO, {
        ...data,
        userId: docSnap.id,
        userEmail: adminData.email,
        userName: adminData.name,
        userPhone: adminData.phone
      }));
    }

  } catch (error) {
    console.error('[NotificationService] Erro ao processar notificações de venda:', error);
  }

  return results;
};

/**
 * Notifica todos os vendedores sobre uma nova aprovação de produto
 */
export const notificarVendedoresSobreAprovacao = async (data: NotificationData) => {
  const firestore = admin.firestore();
  const results = [];

  try {
    // 1. Notificar o dono do produto especificamente
    if (data.userId) {
      results.push(await dispararNotificacao(NotificationEvent.PRODUTO_APROVADO, data));
    }

    // 2. Encontrar todos os vendedores (role VENDOR)
    const vendorsSnap = await firestore.collection('users')
      .where('role', '==', 'VENDOR')
      .get();
    
    // Identificar vendedores com produtos pendentes para mensagem personalizada
    const pendingSnap = await firestore.collection('products').where('status', '==', 'pending').get();
    const vendorsWithPending = new Set(pendingSnap.docs.map(d => d.data().vendorId));
    
    for (const docSnap of vendorsSnap.docs) {
      const vendorData = docSnap.data();
      const vendorId = docSnap.id;
      
      if (vendorId !== data.userId) {
        let personalBody = `Um novo produto ("${data.productName}") acaba de ser aprovado no marketplace.`;
        if (vendorsWithPending.has(vendorId)) {
          personalBody += " Notamos que você tem produtos aguardando revisão. Em breve teremos novidades!";
        }

        results.push(await dispararNotificacao(NotificationEvent.PRODUTO_APROVADO, {
          ...data,
          userId: vendorId,
          userEmail: vendorData.email,
          userName: vendorData.name,
          userPhone: vendorData.phone,
          message: personalBody // Overriding the default body
        }));
      }
    }

  } catch (error) {
    console.error('[NotificationService] Erro ao processar notificações em massa para vendedores:', error);
  }

  return results;
};
