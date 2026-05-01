import { Product, ProductCategory, User, UserRole, Sale, UserStatus } from './types';

export const PLATFORM_COMMISSION_RATE = 0.30;

export const PLATFORM_PAYMENT_INFO = {
    mpesa: {
        number: "841234567",
        name: "PRIME X MARKETPLACE LIMITADA",
        instructions: "Envie o valor via M-Pesa para o número acima."
    },
    emola: {
        number: "861234567",
        name: "PRIME X MARKETPLACE",
        instructions: "Envie o valor via e-Mola para o número acima."
    },
    pix: {
        key: "financeiro@primex.com",
        name: "PRIME X GLOBAL LTDA",
        instructions: "Faça o PIX para a chave acima e anexe o comprovante."
    }
};

export const MOCK_USER: User = {
  id: 'u1',
  name: 'Alex Desenvolvedor',
  email: 'alex@primex.com',
  role: UserRole.ADMIN, 
  avatar: 'https://picsum.photos/seed/user1/200/200',
  balance: 1250.50,
  status: UserStatus.ACTIVE,
  joinedAt: '2023-01-01',
  lastActive: '2026-04-04'
};

export const MOCK_PRODUCTS: Product[] = [
  {
    id: 'p1',
    title: 'Mestrado em Django & Python',
    description: 'O guia definitivo para construir backends seguros com Django e Python. Inclui integração completa com Supabase e autenticação JWT.',
    price: 49.99,
    category: ProductCategory.COURSE,
    vendorId: 'u1',
    vendorName: 'CodeAcademy',
    image: 'https://picsum.photos/seed/django/400/300',
    rating: 4.8,
    sales: 1200,
    commissionRate: 0.30,
    status: 'approved',
    verified: true,
    isFeatured: true,
    stock: 999,
    createdAt: '2023-10-01'
  },
  {
    id: 'p2',
    title: 'Kit Inicial SaaS (React + Node)',
    description: 'Lance sua startup em dias, não meses. Autenticação completa, sistema de cobrança e templates de dashboard prontos para produção.',
    price: 199.00,
    category: ProductCategory.SOFTWARE,
    vendorId: 'u2',
    vendorName: 'DevTools Ltda',
    image: 'https://picsum.photos/seed/saas/400/300',
    rating: 4.9,
    sales: 340,
    commissionRate: 0.30,
    status: 'approved',
    isFeatured: false,
    stock: 50,
    createdAt: '2023-10-02'
  },
  {
    id: 'p3',
    title: 'E-Book Liberdade Financeira',
    description: 'Estratégias comprovadas para renda passiva e investimentos inteligentes na era digital.',
    price: 19.99,
    category: ProductCategory.EBOOK,
    vendorId: 'u3',
    vendorName: 'Guru das Finanças',
    image: 'https://picsum.photos/seed/book/400/300',
    rating: 4.5,
    sales: 5000,
    commissionRate: 0.30,
    status: 'approved',
    isFeatured: false,
    stock: 1000,
    createdAt: '2023-10-03'
  },
  {
    id: 'p4',
    title: 'Mentoria de Carreira 1-a-1',
    description: 'Receba conselhos de carreira personalizados de um Engenheiro Sênior de grandes empresas de tecnologia.',
    price: 150.00,
    category: ProductCategory.OTHERS,
    vendorId: 'u1',
    vendorName: 'Alex Desenvolvedor',
    image: 'https://picsum.photos/seed/mentor/400/300',
    rating: 5.0,
    sales: 15,
    commissionRate: 0.20,
    status: 'approved',
    verified: true,
    isFeatured: true,
    stock: 10,
    createdAt: '2023-10-04'
  }
];

export const MOCK_SALES: Sale[] = [
  { id: 's1', productId: 'p1', productName: 'Mestrado Django', amount: 49.99, date: '01/10/2023', commission: 15.00 },
  { id: 's2', productId: 'p4', productName: 'Mentoria Carreira', amount: 150.00, date: '02/10/2023', commission: 30.00 },
  { id: 's3', productId: 'p1', productName: 'Mestrado Django', amount: 49.99, date: '03/10/2023', commission: 15.00 },
  { id: 's4', productId: 'p2', productName: 'Kit Inicial SaaS', amount: 199.00, date: '05/10/2023', commission: 60.00 },
];
