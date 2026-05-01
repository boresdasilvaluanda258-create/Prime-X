import React, { useState, useEffect, useMemo } from 'react';
import { ProductComment, User, UserRole } from '../types';
import { addComment, subscribeToProductComments, addReply } from '../services/commentService';
import { Star, MessageSquare, Send, Trash2, Shield, User as UserIcon, Clock, CornerDownRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface CommentSectionProps {
  productId: string;
  productTitle: string;
  user: User | null;
  vendorId: string;
}

const CommentSection: React.FC<CommentSectionProps> = ({ productId, productTitle, user, vendorId }) => {
  const [comments, setComments] = useState<ProductComment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [rating, setRating] = useState(5);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'highest_rating'>('newest');

  useEffect(() => {
    const unsubscribe = subscribeToProductComments(productId, (data) => {
      setComments(data);
    });
    return () => unsubscribe();
  }, [productId]);

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newComment.trim()) return;

    setIsSubmitting(true);
    try {
      await addComment({
        productId,
        productTitle,
        vendorId,
        userId: user.id,
        userName: user.name,
        userAvatar: user.avatar || '',
        content: newComment,
        rating,
        status: 'pending', // Comments start as pending for moderation
        createdAt: new Date().toISOString()
      });
      setNewComment('');
      setRating(5);
      alert("Comentário enviado para moderação!");
    } catch (err) {
      console.error("Error adding comment:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReply = async (commentId: string) => {
    if (!user || !replyContent.trim()) return;

    try {
      await addReply(commentId, {
        userId: user.id,
        userName: user.name,
        content: replyContent,
      });
      setReplyTo(null);
      setReplyContent('');
    } catch (err) {
      console.error("Error adding reply:", err);
    }
  };

  const canReply = user && (user.id === vendorId || user.role === UserRole.ADMIN || user.role === UserRole.SUPER_ADMIN);

  const sortedComments = useMemo(() => {
    return [...comments].sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      } else if (sortBy === 'highest_rating') {
        if (b.rating !== a.rating) {
          return b.rating - a.rating;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      return 0;
    });
  }, [comments, sortBy]);

  return (
    <div className="mt-12 space-y-8">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-bold text-white flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-indigo-400" />
          Avaliações e Comentários
        </h3>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-slate-800/50 border border-slate-700 rounded-lg px-2 py-1">
            <span className="text-[10px] text-slate-500 uppercase font-bold">Ordenar por:</span>
            <select 
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent text-xs text-white outline-none cursor-pointer"
            >
              <option value="newest" className="bg-slate-800">Mais Recentes</option>
              <option value="highest_rating" className="bg-slate-800">Melhor Avaliação</option>
            </select>
          </div>
          <span className="text-sm text-slate-400">{comments.length} comentários</span>
        </div>
      </div>

      {/* Add Comment Form */}
      {user ? (
        <form onSubmit={handleSubmitComment} className="bg-slate-800/50 p-6 rounded-2xl border border-slate-700 space-y-4">
          <div className="flex items-center gap-4 mb-2">
            <span className="text-sm font-bold text-slate-400 uppercase">Sua Avaliação:</span>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className={`transition-colors ${star <= rating ? 'text-amber-400' : 'text-slate-600'}`}
                >
                  <Star className={`w-5 h-5 ${star <= rating ? 'fill-amber-400' : ''}`} />
                </button>
              ))}
            </div>
          </div>
          <div className="relative">
            <textarea
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="O que você achou deste produto?"
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:border-indigo-500 transition-colors min-h-[100px] resize-none"
            />
            <button
              type="submit"
              disabled={isSubmitting || !newComment.trim()}
              className="absolute bottom-3 right-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-700 text-white p-2 rounded-lg transition-all"
            >
              {isSubmitting ? <Clock className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            </button>
          </div>
        </form>
      ) : (
        <div className="bg-slate-800/50 p-8 rounded-2xl border border-dashed border-slate-700 text-center">
          <p className="text-slate-400">Você precisa estar logado para deixar um comentário.</p>
        </div>
      )}

      {/* Comments List */}
      <div className="space-y-6">
        <AnimatePresence>
          {sortedComments.map((comment) => (
            <motion.div
              key={comment.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-slate-800/30 p-6 rounded-2xl border border-slate-700/50 space-y-4"
            >
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-slate-700 rounded-full flex items-center justify-center overflow-hidden border border-slate-600">
                    {comment.userAvatar ? (
                      <img src={comment.userAvatar} alt={comment.userName} loading="lazy" className="w-full h-full object-cover" />
                    ) : (
                      <UserIcon className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      {comment.userName}
                      {comment.userId === vendorId && (
                        <span className="text-[10px] bg-indigo-500/20 text-indigo-400 px-1.5 py-0.5 rounded uppercase">Vendedor</span>
                      )}
                    </h4>
                    <div className="flex items-center gap-2">
                      <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star key={star} className={`w-3 h-3 ${star <= comment.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-600'}`} />
                        ))}
                      </div>
                      <span className="text-[10px] text-slate-500">{new Date(comment.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">
                {comment.content}
              </p>

              {/* Replies */}
              {comment.replies && comment.replies.length > 0 && (
                <div className="ml-8 space-y-4 pt-4 border-t border-slate-700/50">
                  {comment.replies.map((reply) => (
                    <div key={reply.id} className="flex gap-3">
                      <CornerDownRight className="w-4 h-4 text-slate-600 shrink-0 mt-1" />
                      <div className="flex-1 bg-slate-900/30 p-3 rounded-xl border border-slate-700/30">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-xs font-bold text-white flex items-center gap-2">
                            {reply.userName}
                            {reply.userId === vendorId && (
                              <span className="text-[10px] bg-indigo-500/20 text-indigo-400 px-1.5 py-0.5 rounded uppercase">Vendedor</span>
                            )}
                          </span>
                          <span className="text-[10px] text-slate-500">{new Date(reply.createdAt).toLocaleDateString()}</span>
                        </div>
                        <p className="text-xs text-slate-400">{reply.content}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Reply Action */}
              {canReply && (
                <div className="pt-2">
                  {replyTo === comment.id ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={replyContent}
                        onChange={(e) => setReplyContent(e.target.value)}
                        placeholder="Escreva sua resposta..."
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                      />
                      <button
                        onClick={() => handleReply(comment.id)}
                        disabled={!replyContent.trim()}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                      >
                        Responder
                      </button>
                      <button
                        onClick={() => setReplyTo(null)}
                        className="text-slate-500 hover:text-white text-xs"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setReplyTo(comment.id)}
                      className="text-xs font-bold text-indigo-400 hover:text-indigo-300 transition-colors"
                    >
                      Responder
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {comments.length === 0 && (
          <div className="text-center py-12 bg-slate-800/20 rounded-3xl border border-dashed border-slate-700">
            <MessageSquare className="w-10 h-10 text-slate-700 mx-auto mb-3" />
            <p className="text-slate-500">Nenhuma avaliação ainda. Seja o primeiro a comentar!</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default CommentSection;
