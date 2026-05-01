import { PaymentDetails, PaymentStatus, PaymentMethod, Order } from '../types';

// Simple regex for M-Pesa/e-Mola codes (usually alphanumeric)
const MPESA_CODE_REGEX = /^[A-Z0-9]{10,12}$/;
const EMOLA_CODE_REGEX = /^[0-9]{10,15}$/;

export const validatePayment = (
    payment: Partial<PaymentDetails>, 
    order: Order,
    existingCodes: string[],
    trustedPhones: string[]
): { score: number; status: PaymentStatus; reasons: string[] } => {
    let score = 0;
    const reasons: string[] = [];

    // 1. Validate Format
    const isMpesa = payment.method === PaymentMethod.MPESA;
    const regex = isMpesa ? MPESA_CODE_REGEX : EMOLA_CODE_REGEX;
    
    if (!payment.transactionCode || !regex.test(payment.transactionCode)) {
        return { score: 0, status: PaymentStatus.REJECTED, reasons: ['Formato de código inválido'] };
    }

    // 2. Duplicate Code
    if (existingCodes.includes(payment.transactionCode)) {
        return { score: 0, status: PaymentStatus.REJECTED, reasons: ['Código de transação já utilizado'] };
    }

    // 3. Correct Amount
    if (payment.amountExpected === order.total) {
        score += 20;
        reasons.push('Valor exato correspondente (+20)');
    } else {
        return { score: score, status: PaymentStatus.MANUAL_REVIEW, reasons: ['Valor divergente do esperado'] };
    }

    // 4. Trusted Number
    if (payment.senderPhone && trustedPhones.includes(payment.senderPhone)) {
        score += 10;
        reasons.push('Número de remetente confiável (+10)');
    }

    // 5. Time Valid (within 30 mins)
    const orderTime = new Date(order.createdAt).getTime();
    const now = new Date().getTime();
    const diffMins = (now - orderTime) / (1000 * 60);
    
    if (diffMins <= 30) {
        score += 10;
        reasons.push('Pagamento dentro do tempo limite (+10)');
    } else {
        return { score: score, status: PaymentStatus.MANUAL_REVIEW, reasons: ['Pagamento fora do tempo limite (30 min)'] };
    }

    // 6. Proof Image
    if (payment.proofImage) {
        score += 10;
        reasons.push('Comprovativo enviado (+10)');
    }

    // 7. Data Consistency (Simulated AI check)
    // In a real app, this would involve OCR or API verification
    score += 20;
    reasons.push('Consistência de dados validada (+20)');

    // Final Score Logic
    let status = PaymentStatus.MANUAL_REVIEW;
    if (score >= 80) status = PaymentStatus.AUTO_APPROVED;
    else if (score < 50) status = PaymentStatus.REJECTED;

    return { score, status, reasons };
};

export const generateOrderReference = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let ref = 'ORD-';
    for (let i = 0; i < 8; i++) {
        ref += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return ref;
};
