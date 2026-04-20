import { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BookOpen, 
  Gamepad2, 
  MessageSquare, 
  ChevronRight, 
  Star, 
  Home,
  Menu,
  X,
  Send,
  Loader2,
  RefreshCw,
  Award,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Sparkles,
  ChevronDown,
  Volume2,
  Mic,
  Ear,
  Headphones,
  Play
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { GLOBAL_SUCCESS_THEMES, BADGES } from './constants';
import { Grade, Theme, QuizQuestion, UserProgress, GameCard, Vocabulary } from './types';
import { geminiService } from './services/geminiService';
import ReactMarkdown from 'react-markdown';

const getLevel = (xp: number) => Math.floor((1 + Math.sqrt(1 + xp / 25)) / 2);
const getXPForLevel = (level: number) => 100 * level * (level - 1);

export default function App() {
  const [activeGrade, setActiveGrade] = useState<Grade>(6);
  const [activeTab, setActiveTab] = useState('home');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [userProgress, setUserProgress] = useState<UserProgress>(() => {
    const saved = localStorage.getItem('sryun_progress');
    if (saved) return JSON.parse(saved);
    return {
      points: 0,
      level: 1,
      badges: [],
      completedThemes: []
    };
  });

  // Level Up Notification
  const [showLevelUp, setShowLevelUp] = useState(false);
  const [oldLevel, setOldLevel] = useState(() => {
    const saved = localStorage.getItem('sryun_progress');
    if (saved) {
      const parsed = JSON.parse(saved);
      return getLevel(parsed.points);
    }
    return 1;
  });

  // Save progress to localStorage
  useEffect(() => {
    localStorage.setItem('sryun_progress', JSON.stringify(userProgress));
  }, [userProgress]);

  // Derived Progress
  const currentLevel = useMemo(() => getLevel(userProgress.points), [userProgress.points]);
  const currentLevelXP = useMemo(() => getXPForLevel(currentLevel), [currentLevel]);
  const nextLevelXP = useMemo(() => getXPForLevel(currentLevel + 1), [currentLevel]);
  const xpInLevel = useMemo(() => userProgress.points - currentLevelXP, [userProgress.points, currentLevelXP]);
  const xpNeededForLevel = useMemo(() => nextLevelXP - currentLevelXP, [nextLevelXP, currentLevelXP]);
  const progressPercent = useMemo(() => (xpInLevel / xpNeededForLevel) * 100, [xpInLevel, xpNeededForLevel]);

  useEffect(() => {
    if (currentLevel > oldLevel) {
      setShowLevelUp(true);
      setOldLevel(currentLevel);
      setTimeout(() => setShowLevelUp(false), 5000);
    }
  }, [currentLevel, oldLevel]);

  // AI Chat State
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'ai', content: string }[]>([
    { role: 'ai', content: 'Chào bạn! Mình là Sryun đây. Hôm nay bạn muốn học gì nào? 🚀' }
  ]);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-slot="scroll-area-viewport"]');
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatMessages, isChatLoading]);

  useEffect(() => {
    const scrollArea = scrollAreaRef.current;
    if (!scrollArea) return;

    const scrollContainer = scrollArea.querySelector('[data-slot="scroll-area-viewport"]');
    if (!scrollContainer) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = scrollContainer;
      // Show button if we're more than 100px away from the bottom
      const isNearBottom = scrollHeight - (scrollTop + clientHeight) < 100;
      setShowScrollDown(!isNearBottom);
    };

    scrollContainer.addEventListener('scroll', handleScroll);
    return () => scrollContainer.removeEventListener('scroll', handleScroll);
  }, [activeTab]);

  const QUICK_PROMPTS = [
    { label: 'Giải thích Present Simple', text: 'Hãy giải thích cho mình về thì Hiện tại đơn (Present Simple) một cách dễ hiểu nhất.' },
    { label: 'Cách dùng "much" và "many"', text: 'Khi nào dùng "much" và khi nào dùng "many"? Cho mình ví dụ nhé.' },
    { label: 'Dịch câu sang tiếng Anh', text: 'Dịch câu này sang tiếng Anh giúp mình: "Trường học của mình rất đẹp và có nhiều cây xanh."' },
    { label: 'Từ vựng Unit 1 lớp 6', text: 'Cho mình xin các từ vựng quan trọng nhất của Unit 1 tiếng Anh lớp 6.' }
  ];

  // Learning State
  const [selectedTheme, setSelectedTheme] = useState<Theme | null>(null);
  const [grammarExplanation, setGrammarExplanation] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<QuizQuestion[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizScore, setQuizScore] = useState(0);
  const [themeVocabulary, setThemeVocabulary] = useState<Vocabulary[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState<string | null>(null);

  const speak = (text: string) => {
    // Sử dụng Google Translate TTS API để có giọng nói tự nhiên và "sẵn có" hơn
    const audioUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=en&client=tw-ob`;
    const audio = new Audio(audioUrl);
    
    // Fallback sang SpeechSynthesis nếu Audio thất bại (ví dụ do chính sách trình duyệt)
    audio.play().catch(() => {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    });
  };

  const startVoiceCapture = (questionId: string) => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Trình duyệt không hỗ trợ nhận diện giọng nói. Hãy dùng Google Chrome!");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;
    
    recognition.onstart = () => {
      setIsRecording(questionId);
      console.log('Recording started...');
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      setIsRecording(null);
      if (event.error === 'not-allowed') {
        alert("Bạn cần cấp quyền truy cập micro để sử dụng tính năng này!");
      }
    };

    recognition.onend = () => {
      setIsRecording(null);
      console.log('Recording ended.');
    };
    
    recognition.onresult = (event: any) => {
      const result = event.results[0][0].transcript;
      console.log('Recognized speech:', result);
      setQuizAnswers(prev => ({ ...prev, [questionId]: result }));
    };

    try {
      recognition.start();
    } catch (e) {
      console.error('Recognition start failed:', e);
      setIsRecording(null);
    }
  };

  // Game State
  const [gameMode, setGameMode] = useState<'match' | 'quiz' | null>(null);
  const [gameState, setGameState] = useState<'idle' | 'loading' | 'playing' | 'result' | 'game-over'>('idle');
  const [gameCards, setGameCards] = useState<GameCard[]>([]);
  const [selectedCards, setSelectedCards] = useState<string[]>([]);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [gameScore, setGameScore] = useState(0);
  const [gameLives, setGameLives] = useState(3);
  
  // Game Quiz State
  const [gameQuiz, setGameQuiz] = useState<QuizQuestion[]>([]);
  const [gameQuizIndex, setGameQuizIndex] = useState(0);

  const startNewGame = async (mode: 'match' | 'quiz') => {
    setGameMode(mode);
    setGameState('loading');
    setGameScore(0);
    setMatchedIds([]);
    setSelectedCards([]);
    setGameLives(3);
    setGameQuizIndex(0);
    
    try {
      const theme = selectedTheme || GLOBAL_SUCCESS_THEMES.find(t => t.grade === activeGrade) || GLOBAL_SUCCESS_THEMES[0];
      
      if (mode === 'match') {
        const data = await geminiService.generateGameData(theme.title);
        const cards: GameCard[] = [];
        data.forEach((pair, idx) => {
          const matchId = `pair-${idx}`;
          cards.push({ id: `word-${idx}`, text: pair.word, type: 'word', matchId });
          cards.push({ id: `meaning-${idx}`, text: pair.meaning, type: 'meaning', matchId });
        });
        setGameCards(cards.sort(() => Math.random() - 0.5));
      } else {
        const quizData = await geminiService.generateQuiz(theme.title);
        setGameQuiz(quizData);
      }
      
      setGameState('playing');
    } catch (error) {
      console.error(error);
      setGameState('idle');
    }
  };

  const handleCardClick = (card: GameCard) => {
    if (gameState !== 'playing' || matchedIds.includes(card.matchId) || selectedCards.includes(card.id)) return;
    if (selectedCards.length >= 2) return;
    
    const newSelected = [...selectedCards, card.id];
    setSelectedCards(newSelected);
    
    if (newSelected.length === 2) {
      const card1 = gameCards.find(c => c.id === newSelected[0])!;
      const card2 = gameCards.find(c => c.id === newSelected[1])!;
      
      if (card1.matchId === card2.matchId && card1.type !== card2.type) {
        setMatchedIds(prev => {
          const updated = [...prev, card1.matchId];
          if (updated.length === gameCards.length / 2) {
            setGameState('result');
            setUserProgress(p => {
              const newPoints = p.points + gameScore + 100;
              const newLevel = getLevel(newPoints);
              return { ...p, points: newPoints, level: newLevel };
            });
          }
          return updated;
        });
        setGameScore(prev => prev + 20);
        setSelectedCards([]);
      } else {
        setGameLives(prev => {
          const newLives = prev - 1;
          if (newLives === 0) setGameState('game-over');
          return newLives;
        });
        setTimeout(() => setSelectedCards([]), 1000);
      }
    }
  };

  const handleGameQuizAnswer = (option: string) => {
    if (gameState !== 'playing' || gameMode !== 'quiz') return;
    
    const currentQ = gameQuiz[gameQuizIndex];
    if (option === currentQ.correctAnswer) {
      setGameScore(prev => prev + 25);
    } else {
      setGameLives(prev => {
        const newLives = prev - 1;
        if (newLives === 0) setGameState('game-over');
        return newLives;
      });
    }

    if (gameQuizIndex < gameQuiz.length - 1) {
      setGameQuizIndex(prev => prev + 1);
    } else {
      setGameState('result');
      setUserProgress(p => {
        const newPoints = p.points + gameScore + 50;
        const newLevel = getLevel(newPoints);
        return { ...p, points: newPoints, level: newLevel };
      });
    }
  };

  const handleQuizSubmit = () => {
    let score = 0;
    quiz.forEach(q => {
      if (quizAnswers[q.id] === q.correctAnswer) {
        score += 20; // 20 XP per correct answer
      }
    });
    setQuizScore(score);
    setQuizSubmitted(true);
    setUserProgress(p => {
      const newPoints = p.points + score;
      const newLevel = getLevel(newPoints);
      return { ...p, points: newPoints, level: newLevel };
    });
  };

  const handleSendMessage = async (customMsg?: string) => {
    const userMsg = customMsg || chatInput;
    if (!userMsg.trim()) return;
    
    setChatInput('');
    const newMessages = [...chatMessages, { role: 'user', content: userMsg }];
    setChatMessages(newMessages as any);
    setIsChatLoading(true);

    try {
      const history = newMessages.map(m => ({
        role: m.role === 'ai' ? 'model' : 'user',
        parts: [{ text: m.content }]
      }));
      
      const aiMsg = await geminiService.chatWithSryun(history as any, selectedTheme?.title);
      setChatMessages(prev => [...prev, { role: 'ai', content: aiMsg }]);
    } catch (error) {
      setChatMessages(prev => [...prev, { role: 'ai', content: 'Ôi, Sryun đang gặp chút trục trặc. Bạn thử lại nhé!' }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleSelectTheme = async (theme: Theme) => {
    setSelectedTheme(theme);
    setActiveTab('learn');
    setIsLoading(true);
    setQuizSubmitted(false);
    setQuizAnswers({});
    try {
      const grammar = await geminiService.explainGrammar(theme.title);
      setGrammarExplanation(grammar);
      const vocabList = await geminiService.generateVocabularyList(theme.title);
      setThemeVocabulary(vocabList);
      const quizData = await geminiService.generateQuiz(theme.title);
      setQuiz(quizData);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const Mascot = ({ className }: { className?: string }) => (
    <motion.div 
      animate={{ y: [0, -10, 0] }}
      transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      className={`relative ${className}`}
    >
      <div className="w-24 h-24 bg-blue-500 rounded-3xl flex items-center justify-center shadow-lg border-4 border-white overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-400 to-blue-600 opacity-50" />
        <div className="relative z-10 flex flex-col items-center">
          <div className="flex gap-2 mb-1">
            <div className="w-3 h-3 bg-white rounded-full animate-pulse" />
            <div className="w-3 h-3 bg-white rounded-full animate-pulse" />
          </div>
          <div className="w-8 h-1 bg-white rounded-full" />
        </div>
      </div>
      <div className="absolute -top-2 -right-2 bg-yellow-400 text-xs font-bold px-2 py-1 rounded-full shadow-sm">
        AI
      </div>
    </motion.div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans selection:bg-blue-100">
      {/* Sidebar Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Level Up Celebration */}
      <AnimatePresence>
        {showLevelUp && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            className="fixed inset-0 flex items-center justify-center z-[100] p-6 pointer-events-none"
          >
            <div className="bg-white rounded-[3rem] p-12 text-center shadow-[0_32px_64px_-12px_rgba(0,0,0,0.3)] border-4 border-yellow-400 pointer-events-auto">
              <motion.div
                animate={{ rotate: [0, 10, -10, 0], scale: [1, 1.2, 1] }}
                transition={{ duration: 1, repeat: Infinity }}
                className="text-8xl mb-6"
              >
                🎉
              </motion.div>
              <h2 className="text-5xl font-black text-slate-800 mb-2">CẤP ĐỘ MỚI!</h2>
              <p className="text-xl text-slate-500 mb-8 font-medium">Chúc mừng! Bạn đã đạt tới</p>
              <div className="text-9xl font-black text-yellow-500 drop-shadow-lg mb-8">
                {currentLevel}
              </div>
              <Button onClick={() => setShowLevelUp(false)} className="rounded-full px-12 py-8 text-2xl font-black bg-blue-600 hover:bg-blue-700 shadow-2xl">
                TIẾP TỤC HÀNH TRÌNH
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside 
        className={`fixed top-0 left-0 h-full w-72 bg-white border-r border-slate-200 z-50 transition-transform lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="p-6 flex flex-col h-full">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold text-xl">S</div>
            <h1 className="text-xl font-bold tracking-tight text-slate-800">Sryun AI 2</h1>
          </div>

          <nav className="space-y-2 flex-1">
            {[
              { id: 'home', icon: Home, label: 'Trang chủ' },
              { id: 'learn', icon: BookOpen, label: 'Học tập' },
              { id: 'games', icon: Gamepad2, label: 'Trò chơi' },
              { id: 'chat', icon: MessageSquare, label: 'Hỏi Sryun' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => { setActiveTab(item.id); setIsSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === item.id ? 'bg-blue-50 text-blue-600 font-semibold' : 'text-slate-500 hover:bg-slate-50'}`}
              >
                <item.icon size={20} />
                {item.label}
              </button>
            ))}
          </nav>

          <div className="mt-auto pt-6 border-t border-slate-100 space-y-4">
            <div className="p-4 bg-slate-50 rounded-2xl space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-tr from-yellow-400 to-orange-500 rounded-full flex items-center justify-center text-white shadow-sm overflow-hidden">
                  <Star size={20} fill="currentColor" />
                </div>
                <div>
                  <p className="text-sm font-black text-slate-800 tracking-tight">{userProgress.points} XP</p>
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Cấp độ {currentLevel}</p>
                </div>
              </div>
              <div className="space-y-1">
                <Progress value={progressPercent} className="h-2 bg-slate-200" />
                <div className="flex justify-between text-[10px] font-bold text-slate-400">
                  <span>{xpInLevel} / {xpNeededForLevel}</span>
                  <span>XP TIẾP THEO</span>
                </div>
              </div>
            </div>

            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => {
                if (confirm('Bạn có chắc muốn xoá toàn bộ tiến trình học tập?')) {
                  localStorage.removeItem('sryun_progress');
                  window.location.reload();
                }
              }}
              className="w-full rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 border-slate-100"
            >
              <RefreshCw size={14} className="mr-2" /> Làm lại từ đầu
            </Button>
          </div>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="lg:ml-72 h-screen flex flex-col overflow-hidden">
        {/* Header */}
        <header className="sticky top-0 bg-white/80 backdrop-blur-md border-b border-slate-200 z-30 px-6 py-4 flex items-center justify-between">
          <button onClick={() => setIsSidebarOpen(true)} className="lg:hidden p-2 hover:bg-slate-100 rounded-lg">
            <Menu size={24} />
          </button>
        </header>

        <div className="p-6 max-w-5xl mx-auto w-full flex-1 flex flex-col min-h-0 h-full">
          {activeTab === 'home' && (
            <div className="flex-1 overflow-y-auto pr-2 no-scrollbar">
              <div className="space-y-8 pb-8">
              {/* Welcome Section */}
              <section className="relative overflow-hidden bg-blue-600 rounded-[2rem] p-8 text-white shadow-2xl shadow-blue-200">
                <div className="relative z-10 flex flex-col md:flex-row items-center gap-8">
                  <Mascot />
                  <div className="text-center md:text-left">
                    <h2 className="text-3xl font-bold mb-2">Chào mừng bạn trở lại!</h2>
                    <p className="text-blue-100 mb-6 max-w-md">Hôm nay chúng ta sẽ cùng nhau chinh phục chương trình Global Success nhé!</p>
                    <Button variant="secondary" className="bg-white text-blue-600 hover:bg-blue-50 rounded-full px-8 py-6 text-lg font-bold shadow-lg" onClick={() => setActiveTab('learn')}>
                      Học ngay thôi!
                    </Button>
                  </div>
                </div>
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-20 -mt-20 blur-3xl" />
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-blue-400/20 rounded-full -ml-10 -mb-10 blur-2xl" />
              </section>

              {/* Grade Selection */}
              <section>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-bold text-slate-800">Chọn lớp của bạn</h3>
                  <div className="flex gap-2">
                    {[6, 7, 8, 9].map((g) => (
                      <button
                        key={g}
                        onClick={() => setActiveGrade(g as Grade)}
                        className={`w-12 h-12 rounded-2xl font-bold transition-all ${activeGrade === g ? 'bg-blue-600 text-white shadow-lg scale-110' : 'bg-white text-slate-400 border border-slate-200 hover:border-blue-300'}`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {GLOBAL_SUCCESS_THEMES.filter(t => t.grade === activeGrade).map((theme) => (
                    <Card key={theme.id} className="group hover:shadow-xl transition-all border-slate-200 overflow-hidden rounded-3xl cursor-pointer" onClick={() => handleSelectTheme(theme)}>
                      <div className="h-32 bg-slate-100 relative overflow-hidden">
                        <img src={`https://picsum.photos/seed/${theme.id}/400/200`} alt={theme.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" referrerPolicy="no-referrer" />
                        <div className="absolute inset-0 bg-black/20" />
                        <div className="absolute top-3 left-3">
                          <Badge className="bg-white/90 text-blue-600 backdrop-blur-sm border-none font-bold">Lớp {theme.grade}</Badge>
                        </div>
                      </div>
                      <CardHeader className="p-5">
                        <CardTitle className="text-lg font-bold group-hover:text-blue-600 transition-colors">{theme.title}</CardTitle>
                        <CardDescription className="line-clamp-2 text-sm">{theme.description}</CardDescription>
                      </CardHeader>
                      <CardContent className="px-5 pb-5 pt-0">
                        <div className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-1 text-slate-500">
                            <BookOpen size={14} />
                            Bài học mới
                          </div>
                          <div className="text-blue-600 font-bold flex items-center gap-1">
                            Bắt đầu <ChevronRight size={16} />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </section>

              {/* Badges */}
              <section>
                <h3 className="text-xl font-bold text-slate-800 mb-6">Huy hiệu của bạn</h3>
                <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar">
                  {BADGES.map((badge) => (
                    <div key={badge.id} className={`flex-shrink-0 w-32 h-40 rounded-3xl border-2 flex flex-col items-center justify-center p-4 text-center transition-all ${userProgress.badges.includes(badge.id) ? 'bg-white border-yellow-400 shadow-lg' : 'bg-slate-50 border-slate-200 opacity-50 grayscale'}`}>
                      <span className="text-4xl mb-2">{badge.icon}</span>
                      <p className="text-sm font-bold text-slate-800 leading-tight mb-1">{badge.name}</p>
                      <p className="text-[10px] text-slate-500">{badge.description}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
          )}

          {activeTab === 'learn' && (
            <div className="flex-1 overflow-y-auto pr-2 no-scrollbar">
              <div className="space-y-6 pb-8">
              {!selectedTheme ? (
                <div className="text-center py-20">
                  <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
                    <BookOpen size={40} />
                  </div>
                  <h3 className="text-xl font-bold text-slate-800">Hãy chọn một bài học để bắt đầu!</h3>
                  <Button className="mt-4 rounded-full" onClick={() => setActiveTab('home')}>Quay lại trang chủ</Button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-4 mb-8">
                    <Button variant="ghost" size="icon" onClick={() => setSelectedTheme(null)} className="rounded-full">
                      <X size={24} />
                    </Button>
                    <div>
                      <h2 className="text-2xl font-bold text-slate-800">{selectedTheme.title}</h2>
                      <p className="text-slate-500">Lớp {selectedTheme.grade} • Global Success</p>
                    </div>
                  </div>

                  <Tabs defaultValue="grammar" className="w-full">
                    <TabsList className="w-full grid grid-cols-3 bg-slate-100 p-1 rounded-2xl mb-8 h-14">
                      <TabsTrigger value="grammar" className="rounded-xl font-bold data-[state=active]:bg-white data-[state=active]:text-blue-600 data-[state=active]:shadow-sm">Ngữ pháp</TabsTrigger>
                      <TabsTrigger value="vocab" className="rounded-xl font-bold data-[state=active]:bg-white data-[state=active]:text-blue-600 data-[state=active]:shadow-sm">Từ vựng</TabsTrigger>
                      <TabsTrigger value="quiz" className="rounded-xl font-bold data-[state=active]:bg-white data-[state=active]:text-blue-600 data-[state=active]:shadow-sm">Luyện tập</TabsTrigger>
                    </TabsList>

                    <TabsContent value="grammar" className="mt-0">
                      <Card className="border-none shadow-xl shadow-slate-200/50 rounded-[2rem] overflow-hidden">
                        <CardContent className="p-8">
                          {isLoading ? (
                            <div className="flex flex-col items-center justify-center py-20 gap-4">
                              <Loader2 className="animate-spin text-blue-600" size={40} />
                              <p className="text-slate-500 font-medium">Sryun đang soạn bài cho bạn...</p>
                            </div>
                          ) : (
                            <div className="prose prose-slate max-w-none">
                              <ReactMarkdown>{grammarExplanation || ''}</ReactMarkdown>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </TabsContent>

                    <TabsContent value="vocab" className="mt-0">
                      {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-20 gap-4">
                          <Loader2 className="animate-spin text-blue-600" size={40} />
                          <p className="text-slate-500 font-medium">Sryun đang chuẩn bị từ vựng cho bạn...</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {themeVocabulary.map((v, i) => (
                            <Card key={i} className="rounded-3xl border-slate-200 hover:shadow-lg transition-all overflow-hidden group">
                              <div className="flex p-4 gap-4">
                                <div className="w-24 h-24 bg-slate-100 rounded-2xl flex-shrink-0 overflow-hidden relative">
                                  <img 
                                    src={`https://loremflickr.com/320/320/${v.imageUrl || v.word}`} 
                                    alt={v.word} 
                                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" 
                                    referrerPolicy="no-referrer" 
                                  />
                                  <div className="absolute inset-0 bg-black/5 group-hover:bg-black/0 transition-colors" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-start justify-between mb-1 gap-2">
                                    <h4 className="text-xl font-bold text-blue-600 truncate">{v.word}</h4>
                                    <Button 
                                      variant="ghost" 
                                      size="icon" 
                                      onClick={() => speak(v.word)}
                                      className="h-8 w-8 rounded-full text-slate-400 hover:text-blue-600 hover:bg-blue-50"
                                    >
                                      <Volume2 size={16} />
                                    </Button>
                                  </div>
                                  <p className="text-sm text-slate-500 italic mb-2">{v.phonetic}</p>
                                  <p className="text-base font-bold text-slate-800 mb-1">{v.meaning}</p>
                                </div>
                              </div>
                              <div className="bg-slate-50 px-5 py-3 text-xs text-slate-500 border-t border-slate-100">
                                <span className="font-bold text-slate-700">Ví dụ:</span> "{v.example}"
                              </div>
                            </Card>
                          ))}
                        </div>
                      )}
                    </TabsContent>

                    <TabsContent value="quiz" className="mt-0">
                      <div className="max-w-2xl mx-auto space-y-6 pb-12">
                        {quizSubmitted && (
                          <motion.div 
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-green-50 border-2 border-green-200 p-6 rounded-[2rem] text-center"
                          >
                            <h3 className="text-2xl font-black text-green-600 mb-1">KẾT QUẢ: {quizScore} XP</h3>
                            <p className="text-green-700 font-medium text-sm">Bạn đã trả lời đúng {quizScore / 20}/{quiz.length} câu hỏi!</p>
                            <Button className="mt-4 rounded-full bg-green-600 hover:bg-green-700" onClick={() => handleSelectTheme(selectedTheme!)}>
                              Làm bài mới
                            </Button>
                          </motion.div>
                        )}

                        {quiz.map((q, idx) => {
                          const isCorrect = q.type === 'choice' || q.type === 'listening' 
                            ? quizAnswers[q.id] === q.correctAnswer
                            : quizAnswers[q.id]?.toLowerCase().replace(/[.,!?;]/g, '') === q.correctAnswer?.toLowerCase().replace(/[.,!?;]/g, '');
                          
                          const isWrong = quizAnswers[q.id] && !isCorrect;

                          return (
                            <Card key={q.id} className={`rounded-3xl border-2 transition-all overflow-hidden ${quizSubmitted ? (isCorrect ? 'border-green-400 bg-green-50/30' : 'border-red-400 bg-red-50/30') : 'border-slate-200 shadow-sm'}`}>
                              <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
                                <div className="flex items-center justify-between mb-2">
                                  <div className="flex items-center gap-2">
                                    <Badge className={`${quizSubmitted ? (isCorrect ? 'bg-green-600' : 'bg-red-600') : 'bg-blue-600'} rounded-lg`}>
                                      Câu {idx + 1}
                                    </Badge>
                                    <Badge variant="outline" className="text-[10px] uppercase font-bold tracking-widest text-slate-500">
                                      {q.type === 'choice' && 'Trắc nghiệm'}
                                      {q.type === 'listening' && 'Nghe'}
                                      {q.type === 'speaking' && 'Nói'}
                                    </Badge>
                                  </div>
                                  {quizSubmitted && (isCorrect ? <CheckCircle2 className="text-green-600" size={20} /> : <AlertCircle className="text-red-600" size={20} />)}
                                </div>
                                <CardTitle className="text-lg font-bold text-slate-800 flex items-start gap-3">
                                  {q.type === 'listening' && <Headphones className="text-blue-600 flex-shrink-0 mt-1" size={20} />}
                                  {q.type === 'speaking' && <Mic className="text-blue-600 flex-shrink-0 mt-1" size={20} />}
                                  {q.question}
                                </CardTitle>
                                {q.type === 'speaking' && (
                                  <div className="mt-4 p-4 bg-blue-50/50 border border-blue-100 rounded-2xl flex items-center justify-between">
                                    <p className="text-xl font-black text-blue-700 italic">"{q.correctAnswer}"</p>
                                    <Button variant="ghost" size="icon" onClick={() => speak(q.correctAnswer)} className="rounded-full text-blue-600">
                                      <Volume2 size={20} />
                                    </Button>
                                  </div>
                                )}
                              </CardHeader>
                              <CardContent className="p-6">
                                {q.type === 'listening' && !quizSubmitted && (
                                  <div className="mb-6 flex justify-center">
                                    <Button 
                                      onClick={() => speak(q.correctAnswer)}
                                      className="w-32 h-32 rounded-full bg-blue-600 hover:bg-blue-700 shadow-xl shadow-blue-200 flex flex-col gap-2"
                                    >
                                      <Play size={40} fill="white" />
                                      <span className="font-bold text-xs">NGHE LẠI</span>
                                    </Button>
                                  </div>
                                )}

                                {q.type === 'speaking' ? (
                                  <div className="space-y-4">
                                    <div className="flex justify-center flex-col items-center gap-4">
                                      <Button 
                                        disabled={quizSubmitted}
                                        onClick={() => startVoiceCapture(q.id)}
                                        className={`w-28 h-28 rounded-full shadow-xl transition-all ${isRecording === q.id ? 'bg-red-500 animate-pulse' : 'bg-blue-600 hover:bg-blue-700'}`}
                                      >
                                        <Mic size={40} className={isRecording === q.id ? 'animate-bounce' : ''} />
                                      </Button>
                                      <p className="text-sm font-bold text-slate-500">
                                        {isRecording === q.id ? 'Đang nghe...' : 'Nhấn để bắt đầu nói'}
                                      </p>
                                    </div>
                                    <div className={`p-4 rounded-2xl border-2 text-center transition-all ${quizAnswers[q.id] ? 'border-blue-200 bg-blue-50/50' : 'border-dashed border-slate-200 min-h-[60px] flex items-center justify-center'}`}>
                                      {quizAnswers[q.id] ? (
                                        <p className="font-bold text-lg text-slate-800">"{quizAnswers[q.id]}"</p>
                                      ) : (
                                        <p className="text-slate-400 text-sm">Giọng nói của bạn sẽ hiện ở đây...</p>
                                      )}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="grid grid-cols-1 gap-3">
                                    {q.options.map((opt, oIdx) => {
                                      const isSelected = quizAnswers[q.id] === opt;
                                      const isRightOption = opt === q.correctAnswer;

                                      return (
                                        <Button 
                                          key={oIdx} 
                                          disabled={quizSubmitted}
                                          onClick={() => setQuizAnswers(prev => ({ ...prev, [q.id]: opt }))}
                                          variant="outline" 
                                          className={`justify-start h-auto py-4 px-6 rounded-2xl border-2 transition-all text-left font-medium ${
                                            quizSubmitted
                                              ? isRightOption 
                                                ? 'bg-green-100 border-green-500 text-green-800' 
                                                : isSelected ? 'bg-red-100 border-red-500 text-red-800 opacity-60' : 'border-slate-100 opacity-40'
                                              : isSelected 
                                                ? 'border-blue-600 bg-blue-50 text-blue-800' 
                                                : 'border-slate-200 hover:border-blue-400 hover:bg-blue-50'
                                          }`}
                                        >
                                          <span className={`w-8 h-8 rounded-full flex items-center justify-center mr-4 flex-shrink-0 font-bold ${isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                                            {String.fromCharCode(65 + oIdx)}
                                          </span>
                                          {opt}
                                        </Button>
                                      );
                                    })}
                                  </div>
                                )}

                                {quizSubmitted && (
                                  <motion.div 
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    className="mt-6 pt-6 border-t border-slate-100"
                                  >
                                    <div className="p-4 bg-slate-50 rounded-2xl">
                                      <p className="text-sm text-slate-700 leading-relaxed">
                                        <span className="font-bold text-blue-600 block mb-1">💡 Lời giải:</span> {q.explanation}
                                      </p>
                                      {q.type === 'speaking' && !isCorrect && (
                                        <p className="text-xs text-red-500 mt-2 font-medium">
                                          Gợi ý: Hãy thử phát âm rõ bài "t-h" hoặc "r" hơn nhé!
                                        </p>
                                      )}
                                    </div>
                                  </motion.div>
                                )}
                              </CardContent>
                            </Card>
                          );
                        })}
                        {!quizSubmitted && quiz.length > 0 && (
                          <div className="text-center pt-8">
                            <Button 
                              onClick={handleQuizSubmit} 
                              disabled={Object.keys(quizAnswers).length < quiz.length}
                              className="rounded-full px-12 py-6 text-xl font-black bg-blue-600 hover:bg-blue-700 shadow-xl shadow-blue-200"
                            >
                              NỘP BÀI NGAY!
                            </Button>
                          </div>
                        )}
                      </div>
                    </TabsContent>
                  </Tabs>
                </>
              )}
            </div>
          </div>
          )}

          {activeTab === 'chat' && (
            <div className="flex-1 min-h-0 h-0 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg">
                    <MessageSquare size={24} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-800">Hỏi Sryun AI</h2>
                    <p className="text-sm text-slate-500">Người bạn học tiếng Anh thông minh</p>
                  </div>
                </div>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setChatMessages([{ role: 'ai', content: 'Chào bạn! Mình là Sryun dây. Hôm nay bạn muốn học gì nào? 🚀' }])}
                  className="text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl"
                >
                  <Trash2 size={18} className="mr-2" /> Xoá chat
                </Button>
              </div>

              <Card className="flex-1 min-h-0 h-0 rounded-[2.5rem] border-2 border-slate-200 shadow-xl shadow-slate-200/40 flex flex-col overflow-hidden bg-white">
                <ScrollArea ref={scrollAreaRef} className="flex-1 min-h-0">
                  <div className="p-6 space-y-6">
                    {chatMessages.map((msg, i) => (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        key={i} 
                        className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div className={`max-w-[85%] flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                          <div className={`w-10 h-10 rounded-2xl flex-shrink-0 flex items-center justify-center text-white font-bold shadow-sm ${msg.role === 'user' ? 'bg-slate-500' : 'bg-blue-600'}`}>
                            {msg.role === 'user' ? 'U' : 'S'}
                          </div>
                          <div className={`p-5 rounded-[1.5rem] text-sm leading-relaxed shadow-sm ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-slate-100 text-slate-800 rounded-tl-none'}`}>
                            <div className="prose prose-sm prose-slate max-w-none dark:prose-invert">
                              <ReactMarkdown>{msg.content}</ReactMarkdown>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                    {isChatLoading && (
                      <div className="flex justify-start">
                        <div className="max-w-[80%] flex gap-3">
                          <div className="w-10 h-10 rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-sm">
                            <Loader2 className="animate-spin" size={20} />
                          </div>
                          <div className="bg-slate-100 p-5 rounded-[1.5rem] rounded-tl-none shadow-sm">
                            <div className="flex gap-1">
                              <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" />
                              <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce [animation-delay:0.2s]" />
                              <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce [animation-delay:0.4s]" />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <AnimatePresence>
                    {showScrollDown && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        className="absolute bottom-4 right-4 z-20"
                      >
                        <Button
                          size="icon"
                          onClick={scrollToBottom}
                          className="w-10 h-10 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-lg animate-bounce"
                        >
                          <ChevronDown size={20} />
                        </Button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </ScrollArea>
                
                <div className="p-6 bg-slate-50 border-t-2 border-slate-100 space-y-4">
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    {QUICK_PROMPTS.map((prompt, i) => (
                      <button
                        key={i}
                        onClick={() => handleSendMessage(prompt.text)}
                        disabled={isChatLoading}
                        className="flex-shrink-0 flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-full text-xs font-bold text-slate-600 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50 transition-all shadow-sm"
                      >
                        <Sparkles size={12} className="text-yellow-500" />
                        {prompt.label}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }} className="flex gap-3">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Hỏi Sryun về bài học hôm nay..."
                      className="flex-1 bg-white border-2 border-slate-200 rounded-[1.5rem] px-6 py-4 focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all font-medium"
                    />
                    <Button type="submit" disabled={isChatLoading || !chatInput.trim()} className="rounded-[1.5rem] w-14 h-14 p-0 bg-blue-600 hover:bg-blue-700 shadow-xl shadow-blue-200">
                      <Send size={24} />
                    </Button>
                  </form>
                </div>
              </Card>
            </div>
          )}

          {activeTab === 'games' && (
            <div className="flex-1 overflow-y-auto pr-2 no-scrollbar">
              <div className="space-y-6 pb-8">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                  <Gamepad2 className="text-blue-600" />
                  Khu vui chơi Sryun
                </h2>
                {gameState === 'playing' && (
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1 font-bold text-red-500 bg-red-50 px-3 py-1.5 rounded-xl border border-red-100">
                      {[...Array(3)].map((_, i) => (
                        <Star key={i} size={16} fill={i < gameLives ? 'currentColor' : 'none'} className={i < gameLives ? 'text-red-500' : 'text-slate-300'} />
                      ))}
                    </div>
                    <div className="text-lg font-bold text-blue-600 bg-blue-50 px-4 py-1.5 rounded-xl border border-blue-100">
                      Điểm: {gameScore}
                    </div>
                  </div>
                )}
              </div>

              {gameState === 'idle' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <Card className="rounded-[2.5rem] border-slate-200 shadow-xl hover:shadow-2xl transition-all overflow-hidden bg-white p-8 group border-2 hover:border-blue-400 cursor-pointer" onClick={() => startNewGame('match')}>
                    <div className="w-20 h-20 bg-blue-100 rounded-[2rem] flex items-center justify-center text-blue-600 mb-6 group-hover:scale-110 transition-transform">
                      <RefreshCw size={40} />
                    </div>
                    <h3 className="text-2xl font-black text-slate-800 mb-2">Lật Thẻ Trí Tuệ</h3>
                    <p className="text-slate-500 mb-6">Nối từ vựng với nghĩa tương ứng. Sai 3 lần sẽ bị loại!</p>
                    <Button className="w-full rounded-2xl py-6 font-bold bg-blue-600 hover:bg-blue-700">Chơi Ngay</Button>
                  </Card>

                  <Card className="rounded-[2.5rem] border-slate-200 shadow-xl hover:shadow-2xl transition-all overflow-hidden bg-white p-8 group border-2 hover:border-purple-400 cursor-pointer" onClick={() => startNewGame('quiz')}>
                    <div className="w-20 h-20 bg-purple-100 rounded-[2rem] flex items-center justify-center text-purple-600 mb-6 group-hover:scale-110 transition-transform">
                      <Award size={40} />
                    </div>
                    <h3 className="text-2xl font-black text-slate-800 mb-2">Đấu Trường Quiz</h3>
                    <p className="text-slate-500 mb-6">Trả lời đúng các câu hỏi hóc búa để nhận thưởng XP khủng!</p>
                    <Button className="w-full rounded-2xl py-6 font-bold bg-purple-600 hover:bg-purple-700">Thách Đấu</Button>
                  </Card>
                </div>
              )}

              {gameState === 'loading' && (
                <div className="text-center py-32 space-y-4">
                  <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }}>
                    <Loader2 className="text-blue-600 mx-auto" size={48} />
                  </motion.div>
                  <p className="text-slate-500 font-bold uppercase tracking-widest text-sm">Sryun đang chuẩn bị thử thách...</p>
                </div>
              )}

              {gameState === 'playing' && gameMode === 'match' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-4">
                  {gameCards.map((card) => {
                    const isSelected = selectedCards.includes(card.id);
                    const isMatched = matchedIds.includes(card.matchId);
                    
                    return (
                      <motion.button
                        key={card.id}
                        whileHover={{ scale: isMatched ? 1 : 1.05 }}
                        whileTap={{ scale: isMatched ? 1 : 0.95 }}
                        onClick={() => handleCardClick(card)}
                        disabled={isMatched}
                        className={`h-28 rounded-3xl p-4 flex items-center justify-center text-center font-bold text-sm transition-all shadow-sm border-2 ${
                          isMatched 
                            ? 'bg-green-50 border-green-200 text-green-600 opacity-60' 
                            : isSelected 
                              ? 'bg-blue-600 border-blue-600 text-white shadow-lg' 
                              : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300'
                        }`}
                      >
                        {card.text}
                      </motion.button>
                    );
                  })}
                </div>
              )}

              {gameState === 'playing' && gameMode === 'quiz' && (
                <div className="max-w-xl mx-auto">
                   <div className="mb-8 flex justify-between items-center bg-slate-100 p-2 rounded-2xl">
                    <div className="px-4 py-2 font-bold text-slate-600">Câu hỏi {gameQuizIndex + 1}/{gameQuiz.length}</div>
                    <Progress value={((gameQuizIndex + 1) / gameQuiz.length) * 100} className="w-1/2 h-2" />
                  </div>
                  <Card className="rounded-[2.5rem] p-8 border-2 border-slate-200 shadow-xl overflow-hidden">
                    <h3 className="text-2xl font-bold text-slate-800 mb-8 leading-tight">{gameQuiz[gameQuizIndex].question}</h3>
                    <div className="grid grid-cols-1 gap-4">
                      {gameQuiz[gameQuizIndex].options.map((opt, i) => (
                        <Button 
                          key={i} 
                          variant="outline" 
                          onClick={() => handleGameQuizAnswer(opt)}
                          className="justify-start h-auto py-5 px-6 rounded-2xl border-2 hover:border-purple-500 hover:bg-purple-50 transition-all font-bold text-lg"
                        >
                          <span className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mr-4 flex-shrink-0 text-slate-500">{String.fromCharCode(65 + i)}</span>
                          {opt}
                        </Button>
                      ))}
                    </div>
                  </Card>
                </div>
              )}

              {gameState === 'game-over' && (
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center py-20 bg-white rounded-[2.5rem] border-2 border-red-200 shadow-2xl space-y-6">
                  <div className="text-7xl mb-4">😰</div>
                  <h3 className="text-4xl font-black text-slate-800">GAME OVER!</h3>
                  <p className="text-slate-500 max-w-sm mx-auto">Sryun đã cố gắng cứu bạn nhưng hết lượt mất rồi. Đừng buồn, chơi lại nhé!</p>
                  <div className="flex gap-4 justify-center pt-4">
                    <Button variant="outline" onClick={() => setGameState('idle')} className="rounded-full px-8 py-6 font-bold">Quay Lại</Button>
                    <Button onClick={() => startNewGame(gameMode!)} className="rounded-full px-8 py-6 bg-blue-600 font-bold shadow-lg shadow-blue-200">
                      THỬ LẠI NGAY
                    </Button>
                  </div>
                </motion.div>
              )}

              {gameState === 'result' && (
                <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center py-16 bg-white rounded-[2.5rem] border-4 border-green-500 shadow-2xl space-y-6">
                  <div className="w-32 h-32 bg-green-100 rounded-full flex items-center justify-center mx-auto text-green-600">
                    <Award size={64} />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-4xl font-black text-slate-800 tracking-tight">CHIẾN THẮNG!</h3>
                    <p className="text-slate-500 text-lg">Bạn là một phù thủy tiếng Anh thực thụ!</p>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <div className="text-6xl font-black text-green-600">{gameScore}</div>
                    <div className="text-sm font-bold text-slate-400 uppercase tracking-widest">{gameMode === 'match' ? '+100 XP BONUS' : '+50 XP BONUS'}</div>
                  </div>
                  <div className="flex gap-4 justify-center pt-8">
                    <Button variant="outline" onClick={() => setGameState('idle')} className="rounded-full px-8 py-6 font-bold">Chọn Trò Khác</Button>
                    <Button onClick={() => startNewGame(gameMode!)} className="rounded-full px-8 py-6 bg-blue-600 font-bold shadow-lg shadow-blue-200">
                      <RefreshCw className="mr-2" size={20} /> CHƠI LẠI
                    </Button>
                  </div>
                </motion.div>
              )}
            </div>
          </div>
          )}
        </div>
      </main>
    </div>
  );
}
