import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Upload, 
  X, 
  Plus, 
  FileText, 
  Video, 
  Archive, 
  Check, 
  AlertCircle, 
  Loader2,
  ChevronDown,
  ChevronUp,
  GripVertical
} from 'lucide-react';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, storage, auth, handleFirestoreError, OperationType } from '../firebase';
import { ProductCategory, PaymentMethod, ProductNiche } from '../types';
import { createNotification } from '../services/notificationService';
import { 
  generateProductDescription, 
  improveDescription, 
  suggestProductDetails, 
  analyzeContentSafety, 
  generateProductCover 
} from '../services/aiService';
import { Sparkles, Wand2, ShieldCheck, TrendingUp, Image as ImageIcon } from 'lucide-react';

interface ProductFormProps {
  onSuccess: () => void;
  onCancel: () => void;
}

interface Module {
  id: string;
  title: string;
  files: ProductFile[];
}

interface ProductFile {
  id: string;
  name: string;
  size: number;
  type: string;
  url?: string;
  uploadProgress: number;
  status: 'pending' | 'uploading' | 'completed' | 'error';
}

const CATEGORIES = ['Ebook', 'Curso', 'Templates', 'Software', 'Outros'];
const NICHES = ['Marketing', 'Programação', 'Finanças', 'Educação', 'Design', 'Saúde', 'Negócios'];
const PAYMENT_METHODS = [
  { id: 'paypal', label: 'PayPal' },
  { id: 'emola', label: 'e-Mola' },
  { id: 'mpesa', label: 'M-Pesa' }
];

const ProductForm: React.FC<ProductFormProps> = ({ onSuccess, onCancel }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [price, setPrice] = useState('');
  const [promoPrice, setPromoPrice] = useState('');
  const [affiliateCommissionRate, setAffiliateCommissionRate] = useState('10');
  const [selectedNiches, setSelectedNiches] = useState<string[]>([]);
  const [selectedPayments, setSelectedPayments] = useState<string[]>([]);
  
  // Cover Image State
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  // Digital Files State
  const [modules, setModules] = useState<Module[]>([
    { id: 'default', title: 'Ficheiros do Produto', files: [] }
  ]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeModuleId, setActiveModuleId] = useState('default');

  // AI State
  const [isGeneratingDescription, setIsGeneratingDescription] = useState(false);
  const [isImprovingDescription, setIsImprovingDescription] = useState(false);
  const [isSuggestingDetails, setIsSuggestingDetails] = useState(false);
  const [isGeneratingCover, setIsGeneratingCover] = useState(false);
  const [isAnalyzingSafety, setIsAnalyzingSafety] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<{
    isSafe: boolean;
    reason: string;
    suggestions: string[];
    performancePrediction: string;
    estimatedSales: string;
  } | null>(null);

  const handleAIDescription = async () => {
    if (!title) return setError('Introduza o título para gerar uma descrição');
    setIsGeneratingDescription(true);
    try {
      const result = await generateProductDescription(title, category);
      if (result) setDescription(result);
    } catch (err) {
      console.error(err);
      setError('Erro ao gerar a descrição com IA');
    } finally {
      setIsGeneratingDescription(false);
    }
  };

  const handleAIImprove = async () => {
    if (!description) return setError('Escreva algo para melhorar');
    setIsImprovingDescription(true);
    try {
      const result = await improveDescription(description);
      if (result) setDescription(result);
    } catch (err) {
      console.error(err);
      setError('Erro ao melhorar a descrição com IA');
    } finally {
      setIsImprovingDescription(false);
    }
  };

  const handleAISuggestDetails = async () => {
    if (!title) return setError('Introduza o título para receber sugestões');
    setIsSuggestingDetails(true);
    try {
      const result = await suggestProductDetails(title);
      if (result.category) setCategory(result.category);
      if (result.niches) setSelectedNiches(result.niches);
      if (result.suggestedPrice) setPrice(result.suggestedPrice.toString());
      
      setAiAnalysis(prev => ({
        ...prev,
        isSafe: prev?.isSafe ?? true,
        reason: prev?.reason ?? '',
        suggestions: prev?.suggestions ?? [],
        performancePrediction: result.performancePrediction,
        estimatedSales: result.estimatedSales
      }));
    } catch (err) {
      console.error(err);
      setError('Erro ao sugerir detalhes com IA');
    } finally {
      setIsSuggestingDetails(false);
    }
  };

  const handleAIGenerateCover = async () => {
    if (!title) return setError('Introduza o título para gerar uma capa');
    setIsGeneratingCover(true);
    try {
      const result = await generateProductCover(title, category);
      if (result) {
        setCoverPreview(result);
        // Convert base64 to file for upload
        const res = await fetch(result);
        const blob = await res.blob();
        const file = new File([blob], "ai-cover.png", { type: "image/png" });
        setCoverImage(file);
      }
    } catch (err) {
      console.error(err);
      setError('Erro ao gerar a capa com IA');
    } finally {
      setIsGeneratingCover(false);
    }
  };

  const handleAISafetyCheck = async () => {
    if (!title || !description) return setError('O título e a descrição são necessários para a análise de segurança');
    setIsAnalyzingSafety(true);
    try {
      const safety = await analyzeContentSafety(title, description);
      
      setAiAnalysis(prev => ({
        isSafe: safety.isSafe,
        reason: safety.reason,
        suggestions: safety.suggestions,
        performancePrediction: prev?.performancePrediction ?? '',
        estimatedSales: prev?.estimatedSales ?? ''
      }));
      
      if (!safety.isSafe) {
        setError(`Atenção: ${safety.reason}`);
      } else {
        setError(null);
      }
    } catch (err) {
      console.error(err);
      setError('Erro ao analisar a segurança com IA');
    } finally {
      setIsAnalyzingSafety(false);
    }
  };

  const handleAIScan = async () => {
    if (!title || !description) return setError('O título e a descrição são necessários para a análise');
    setIsAnalyzingSafety(true);
    try {
      const safety = await analyzeContentSafety(title, description);
      const details = await suggestProductDetails(title);
      
      setAiAnalysis({
        isSafe: safety.isSafe,
        reason: safety.reason,
        suggestions: safety.suggestions,
        performancePrediction: details.performancePrediction,
        estimatedSales: details.estimatedSales
      });
      
      if (!safety.isSafe) {
        setError(`Atenção: ${safety.reason}`);
      }
    } catch (err) {
      console.error(err);
      setError('Erro ao analisar o conteúdo com IA');
    } finally {
      setIsAnalyzingSafety(false);
    }
  };

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setError('A imagem de capa deve ter no máximo 2MB');
        return;
      }
      if (!['image/jpeg', 'image/png'].includes(file.type)) {
        setError('Apenas JPG e PNG são permitidos para a capa');
        return;
      }
      setCoverImage(file);
      const reader = new FileReader();
      reader.onloadend = () => setCoverPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []) as File[];
    if (selectedFiles.length === 0) return;

    // Validate file size (Max 100MB per file)
    const MAX_FILE_SIZE = 100 * 1024 * 1024;
    const oversizedFiles = selectedFiles.filter(file => file.size > MAX_FILE_SIZE);
    if (oversizedFiles.length > 0) {
      setError(`Os seguintes ficheiros excedem o limite de 100MB: ${oversizedFiles.map(f => f.name).join(', ')}`);
      return;
    }

    const newFiles: ProductFile[] = selectedFiles.map(file => ({
      id: Math.random().toString(36).substr(2, 9),
      name: file.name,
      size: file.size,
      type: file.type,
      uploadProgress: 0,
      status: 'pending'
    }));

    setModules(prev => prev.map(mod => {
      if (mod.id === activeModuleId) {
        return { ...mod, files: [...mod.files, ...newFiles] };
      }
      return mod;
    }));

    // Start uploading each file
    selectedFiles.forEach((file, index) => {
      uploadFile(file, newFiles[index].id, activeModuleId);
    });
  };

  const uploadFile = (file: File, fileId: string, moduleId: string) => {
    if (!auth.currentUser) return;

    const storageRef = ref(storage, `products/${auth.currentUser.uid}/${Date.now()}_${file.name}`);
    const uploadTask = uploadBytesResumable(storageRef, file);

    uploadTask.on('state_changed', 
      (snapshot) => {
        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        updateFileStatus(moduleId, fileId, { uploadProgress: progress, status: 'uploading' });
      }, 
      (error) => {
        console.error("Upload error:", error);
        updateFileStatus(moduleId, fileId, { status: 'error' });
      }, 
      async () => {
        const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
        updateFileStatus(moduleId, fileId, { 
          status: 'completed', 
          url: downloadURL,
          uploadProgress: 100 
        });
      }
    );
  };

  const updateFileStatus = (moduleId: string, fileId: string, updates: Partial<ProductFile>) => {
    setModules(prev => prev.map(mod => {
      if (mod.id === moduleId) {
        return {
          ...mod,
          files: mod.files.map(f => f.id === fileId ? { ...f, ...updates } : f)
        };
      }
      return mod;
    }));
  };

  const removeFile = (moduleId: string, fileId: string) => {
    setModules(prev => prev.map(mod => {
      if (mod.id === moduleId) {
        return { ...mod, files: mod.files.filter(f => f.id !== fileId) };
      }
      return mod;
    }));
  };

  const addModule = () => {
    const newModule: Module = {
      id: Math.random().toString(36).substr(2, 9),
      title: `Módulo ${modules.length + 1}`,
      files: []
    };
    setModules([...modules, newModule]);
    setActiveModuleId(newModule.id);
  };

  const removeModule = (id: string) => {
    if (modules.length === 1) return;
    setModules(modules.filter(m => m.id !== id));
    if (activeModuleId === id) setActiveModuleId(modules[0].id);
  };

  const toggleNiche = (niche: string) => {
    setSelectedNiches(prev => 
      prev.includes(niche) ? prev.filter(n => n !== niche) : [...prev, niche]
    );
  };

  const togglePayment = (id: string) => {
    setSelectedPayments(prev => 
      prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;

    // Validation
    if (!title) return setError('O título do produto é obrigatório');
    if (!price) return setError('O preço é obrigatório');
    if (selectedPayments.length === 0) return setError('Selecione pelo menos um método de pagamento');
    
    const allFiles = modules.flatMap(m => m.files);
    if (allFiles.length === 0) return setError('Faça upload de pelo menos um ficheiro digital');
    if (allFiles.some(f => f.status !== 'completed')) return setError('Aguarde a conclusão de todos os carregamentos');

    setLoading(true);
    setError(null);

    try {
      let coverUrl = '';
      if (coverImage) {
        const coverRef = ref(storage, `covers/${auth.currentUser.uid}/${Date.now()}_${coverImage.name}`);
        const uploadTask = await uploadBytesResumable(coverRef, coverImage);
        coverUrl = await getDownloadURL(uploadTask.ref);
      }

      const productData = {
        title,
        description,
        category,
        price: parseFloat(price),
        promoPrice: promoPrice ? parseFloat(promoPrice) : null,
        niches: selectedNiches,
        paymentMethods: selectedPayments,
        image: coverUrl,
        vendorId: auth.currentUser.uid,
        vendorName: auth.currentUser.displayName || 'Vendedor',
        modules: modules.map(m => ({
          title: m.title,
          files: m.files.map(f => ({
            name: f.name,
            size: f.size,
            type: f.type,
            url: f.url
          }))
        })),
        status: 'active',
        createdAt: serverTimestamp(),
        sales: 0,
        rating: 0,
        reviews: 0,
        commissionRate: 0.30,
        affiliateCommissionRate: parseFloat(affiliateCommissionRate),
        isFeatured: false,
        stock: 999,
        // Security settings
        security: {
          downloadLimit: 5,
          linkExpiryHours: 24,
          requirePayment: true
        }
      };

      await addDoc(collection(db, 'products'), productData);
      
      // Create admin notification for new product
      await createNotification({
        userId: 'admin',
        title: 'Novo Produto Submetido',
        message: `O vendedor ${productData.vendorName} submeteu o produto "${productData.title}" para aprovação.`,
        type: 'info',
        link: '/dashboard?tab=super_admin&sub=products'
      });

      onSuccess();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'products');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8 max-h-[80vh] overflow-y-auto pr-4 custom-scrollbar">
      {error && (
        <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-4 rounded-xl flex items-center gap-3">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      {/* Basic Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest">Título do Produto *</label>
              <button 
                type="button"
                onClick={handleAISuggestDetails}
                disabled={isSuggestingDetails || !title}
                className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 bg-indigo-500/10 px-2 py-1 rounded-lg border border-indigo-500/20 disabled:opacity-50"
              >
                {isSuggestingDetails ? <Loader2 className="h-3 w-3 animate-spin" /> : <Wand2 className="h-3 w-3" />}
                Sugerir Detalhes (IA)
              </button>
            </div>
            <input 
              type="text" 
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:border-indigo-500 transition-colors"
              placeholder="Ex: Curso Master de React"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Categoria</label>
            <select 
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:border-indigo-500 transition-colors appearance-none"
            >
              {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest">Imagem de Capa (Max 2MB)</label>
            <button 
              type="button"
              onClick={handleAIGenerateCover}
              disabled={isGeneratingCover || !title}
              className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 bg-indigo-500/10 px-2 py-1 rounded-lg border border-indigo-500/20 disabled:opacity-50"
            >
              {isGeneratingCover ? <Loader2 className="h-3 w-3 animate-spin" /> : <ImageIcon className="h-3 w-3" />}
              Gerar Capa (IA)
            </button>
          </div>
          <div 
            onClick={() => coverInputRef.current?.click()}
            className="h-[140px] border-2 border-dashed border-slate-700 rounded-2xl flex flex-col items-center justify-center cursor-pointer hover:border-indigo-500 hover:bg-indigo-500/5 transition-all overflow-hidden relative group"
          >
            {coverPreview ? (
              <>
                <img src={coverPreview} alt="Preview" loading="lazy" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                  <Upload className="h-6 w-6 text-white" />
                </div>
              </>
            ) : (
              <>
                <Upload className="h-8 w-8 text-slate-500 mb-2" />
                <span className="text-xs text-slate-400">Clique para upload</span>
              </>
            )}
          </div>
          <input 
            type="file" 
            ref={coverInputRef} 
            onChange={handleCoverChange} 
            className="hidden" 
            accept="image/png, image/jpeg"
          />
        </div>
      </div>

      {/* Description */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest">Descrição Detalhada</label>
          <div className="flex gap-2">
            <button 
              type="button"
              onClick={handleAIDescription}
              disabled={isGeneratingDescription || !title}
              className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 bg-indigo-500/10 px-2 py-1 rounded-lg border border-indigo-500/20 disabled:opacity-50"
            >
              {isGeneratingDescription ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
              Gerar com IA
            </button>
            <button 
              type="button"
              onClick={handleAIImprove}
              disabled={isImprovingDescription || !description}
              className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 bg-indigo-500/10 px-2 py-1 rounded-lg border border-indigo-500/20 disabled:opacity-50"
            >
              {isImprovingDescription ? <Loader2 className="h-3 w-3 animate-spin" /> : <Wand2 className="h-3 w-3" />}
              Melhorar com IA
            </button>
            <button 
              type="button"
              onClick={handleAISafetyCheck}
              disabled={isAnalyzingSafety || !title || !description}
              className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 bg-indigo-500/10 px-2 py-1 rounded-lg border border-indigo-500/20 disabled:opacity-50"
            >
              {isAnalyzingSafety ? <Loader2 className="h-3 w-3 animate-spin" /> : <ShieldCheck className="h-3 w-3" />}
              Analisar Segurança
            </button>
          </div>
        </div>
        <div className="bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
          <ReactQuill 
            theme="snow" 
            value={description} 
            onChange={setDescription}
            className="text-white"
          />
        </div>
      </div>

      {/* Digital Files & Modules */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest">Ficheiros Digitais</label>
          {category === 'Curso' && (
            <button 
              type="button"
              onClick={addModule}
              className="text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
            >
              <Plus className="h-3 w-3" /> Adicionar módulo
            </button>
          )}
        </div>

        <div className="space-y-4">
          {modules.map((mod) => (
            <div key={mod.id} className="bg-slate-800/50 border border-slate-700 rounded-2xl overflow-hidden">
              <div className="p-4 bg-slate-800 flex items-center justify-between border-b border-slate-700">
                <div className="flex items-center gap-3">
                  <GripVertical className="h-4 w-4 text-slate-600" />
                  <input 
                    type="text"
                    value={mod.title}
                    onChange={(e) => {
                      const newTitle = e.target.value;
                      setModules(prev => prev.map(m => m.id === mod.id ? { ...m, title: newTitle } : m));
                    }}
                    className="bg-transparent border-none text-sm font-bold text-white outline-none focus:ring-0 p-0"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    type="button"
                    onClick={() => {
                      setActiveModuleId(mod.id);
                      fileInputRef.current?.click();
                    }}
                    className="p-2 hover:bg-slate-700 rounded-lg text-indigo-400 transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  {modules.length > 1 && (
                    <button 
                      type="button"
                      onClick={() => removeModule(mod.id)}
                      className="p-2 hover:bg-rose-500/20 rounded-lg text-rose-400 transition-colors"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="p-4 space-y-2">
                {mod.files.length === 0 ? (
                  <div className="text-center py-6 border-2 border-dashed border-slate-700/50 rounded-xl">
                    <p className="text-xs text-slate-500">Nenhum ficheiro neste módulo</p>
                  </div>
                ) : (
                  mod.files.map(file => (
                    <div key={file.id} className="bg-slate-900/50 border border-slate-700 rounded-xl p-3 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 bg-slate-800 rounded-lg flex items-center justify-center shrink-0">
                          {file.type.includes('video') ? <Video className="h-4 w-4 text-indigo-400" /> : 
                           file.type.includes('zip') ? <Archive className="h-4 w-4 text-amber-400" /> :
                           <FileText className="h-4 w-4 text-emerald-400" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">{file.name}</p>
                          <p className="text-[10px] text-slate-500">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        {file.status === 'uploading' && (
                          <div className="w-24 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${file.uploadProgress}%` }}
                              className="h-full bg-indigo-500"
                            />
                          </div>
                        )}
                        {file.status === 'completed' && <Check className="h-4 w-4 text-emerald-500" />}
                        {file.status === 'error' && <AlertCircle className="h-4 w-4 text-rose-500" />}
                        <button 
                          type="button"
                          onClick={() => removeFile(mod.id, file.id)}
                          className="text-slate-500 hover:text-rose-400 transition-colors"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileSelect} 
          className="hidden" 
          multiple
          accept=".pdf,.zip,.mp4,.docx,.pptx"
        />
        <p className="text-[10px] text-slate-500 italic">Formatos aceites: PDF, ZIP, MP4, DOCX, PPTX. Limite recomendado de 100MB por ficheiro.</p>
      </div>

      {/* Pricing & Payments */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Preço (MT) *</label>
              <input 
                type="number" 
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:border-indigo-500 transition-colors"
                placeholder="0.00"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Preço Promo (MT)</label>
              <input 
                type="number" 
                value={promoPrice}
                onChange={(e) => setPromoPrice(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:border-indigo-500 transition-colors"
                placeholder="0.00"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Comissão de Afiliado (%)</label>
            <div className="flex items-center gap-4">
              <input 
                type="range" 
                min="0" 
                max="90" 
                step="5"
                value={affiliateCommissionRate}
                onChange={(e) => setAffiliateCommissionRate(e.target.value)}
                className="flex-1 accent-indigo-500"
              />
              <span className="text-lg font-bold text-indigo-400 w-12">{affiliateCommissionRate}%</span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Defina quanto os afiliados ganharão por cada venda indicada.</p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Métodos de Pagamento *</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {PAYMENT_METHODS.map(method => (
                <button
                  key={method.id}
                  type="button"
                  onClick={() => togglePayment(method.id)}
                  className={`py-3 rounded-xl border text-xs font-bold transition-all ${
                    selectedPayments.includes(method.id)
                    ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-900/20'
                    : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                  }`}
                >
                  {method.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Nichos / Tags</label>
          <div className="flex flex-wrap gap-2">
            {NICHES.map(niche => (
              <button
                key={niche}
                type="button"
                onClick={() => toggleNiche(niche)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
                  selectedNiches.includes(niche)
                  ? 'bg-indigo-500/20 border border-indigo-500 text-indigo-400'
                  : 'bg-slate-800 border border-slate-700 text-slate-500 hover:border-slate-600'
                }`}
              >
                {niche}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Security Info */}
      <div className="bg-indigo-500/5 border border-indigo-500/10 rounded-2xl p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 bg-indigo-500/20 rounded-lg flex items-center justify-center text-indigo-400">
            <Check className="h-4 w-4" />
          </div>
          <h4 className="text-sm font-bold text-white">Segurança Prime X ativada</h4>
        </div>
        <ul className="space-y-2">
          <li className="text-xs text-slate-400 flex items-center gap-2">
            <div className="w-1 h-1 bg-indigo-500 rounded-full" />
            Download libertado apenas após confirmação de pagamento
          </li>
          <li className="text-xs text-slate-400 flex items-center gap-2">
            <div className="w-1 h-1 bg-indigo-500 rounded-full" />
            Links temporários e únicos gerados automaticamente
          </li>
          <li className="text-xs text-slate-400 flex items-center gap-2">
            <div className="w-1 h-1 bg-indigo-500 rounded-full" />
            Limite de 5 downloads por utilizador para evitar pirataria
          </li>
        </ul>
      </div>

      {/* AI Analysis & Performance */}
      <AnimatePresence>
        {aiAnalysis && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-6"
          >
            <div className={`p-6 rounded-2xl border ${aiAnalysis.isSafe ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-rose-500/5 border-rose-500/20'}`}>
              <div className="flex items-center gap-3 mb-4">
                <ShieldCheck className={`h-5 w-5 ${aiAnalysis.isSafe ? 'text-emerald-400' : 'text-rose-400'}`} />
                <h4 className="text-sm font-bold text-white">Análise de Qualidade (IA)</h4>
              </div>
              <p className={`text-xs mb-4 ${aiAnalysis.isSafe ? 'text-emerald-400' : 'text-rose-400'}`}>
                {aiAnalysis.isSafe ? 'Conteúdo seguro e de alta qualidade.' : aiAnalysis.reason}
              </p>
              {aiAnalysis.suggestions.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Sugestões de Melhoria:</p>
                  <ul className="space-y-1">
                    {aiAnalysis.suggestions.map((s, i) => (
                      <li key={i} className="text-[10px] text-slate-400 flex items-center gap-2">
                        <div className="w-1 h-1 bg-indigo-500 rounded-full" />
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="bg-indigo-500/5 border border-indigo-500/20 p-6 rounded-2xl">
              <div className="flex items-center gap-3 mb-4">
                <TrendingUp className="h-5 w-5 text-indigo-400" />
                <h4 className="text-sm font-bold text-white">Previsão de Desempenho (IA)</h4>
              </div>
              <div className="space-y-4">
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">Estimativa de Vendas:</p>
                  <span className="bg-indigo-500/20 text-indigo-400 px-2 py-1 rounded text-[10px] font-bold">
                    {aiAnalysis.estimatedSales}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {aiAnalysis.performancePrediction}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Actions */}
      <div className="flex items-center justify-between pt-6 border-t border-slate-800">
        <button 
          type="button"
          onClick={handleAIScan}
          disabled={isAnalyzingSafety || !title || !description}
          className="text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-2 bg-indigo-500/10 px-4 py-2 rounded-xl border border-indigo-500/20 disabled:opacity-50"
        >
          {isAnalyzingSafety ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Análise Completa (IA)
        </button>
        <div className="flex items-center gap-4">
          <button 
            type="button"
            onClick={onCancel}
            className="px-6 py-3 rounded-xl text-sm font-bold text-slate-400 hover:text-white transition-colors"
          >
            Cancelar
          </button>
          <button 
            type="submit"
            disabled={loading || (aiAnalysis && !aiAnalysis.isSafe)}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-8 py-3 rounded-xl text-sm font-bold transition-all flex items-center gap-2 shadow-lg shadow-indigo-900/20"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Publicando...
              </>
            ) : (
              <>
                Publicar Produto
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
};

export default ProductForm;
