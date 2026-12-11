import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

interface Banner {
  id: string;
  image_url: string;
  title: string | null;
  subtitle: string | null;
  button_text: string | null;
  link_url: string | null;
  expires_at: string | null;
}

const FALLBACK_BANNERS = [
  {
    id: "1",
    image_url: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?q=80&w=1200&auto=format&fit=crop",
    title: "Sua refeição favorita",
    subtitle: "Entregue com velocidade em qualquer lugar da cidade.",
    button_text: "Peça Agora",
    link_url: "/restaurantes",
    expires_at: null,
  },
];

const HomeBannerCarousel = () => {
  const navigate = useNavigate();
  const [banners, setBanners] = useState<Banner[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const [loading, setLoading] = useState(true);

  const handleBannerClick = (url: string | null) => {
    if (!url || url === "#") return;
    if (url.startsWith("http://") || url.startsWith("https://")) {
      window.open(url, "_blank");
    } else {
      navigate(url);
    }
  };

  useEffect(() => {
    const fetchBanners = async () => {
      try {
        const { data, error } = await supabase
          .from("home_banners")
          .select("*")
          .eq("is_active", true)
          .order("position", { ascending: true });

        if (error) throw error;

        const now = new Date();
        const availableBanners =
          data?.filter((banner) =>
            banner.link_url !== "/servicos" &&
            (!banner.expires_at || new Date(banner.expires_at).getTime() > now.getTime())
          ) ?? [];
        if (availableBanners.length > 0) {
          setBanners(availableBanners);
        } else {
          setBanners(FALLBACK_BANNERS);
        }
      } catch (err) {
        console.error("Error fetching banners:", err);
        setBanners(FALLBACK_BANNERS);
      } finally {
        setLoading(false);
      }
    };

    fetchBanners();
  }, []);

  useEffect(() => {
    if (banners.length <= 1) return;

    const timer = setInterval(() => {
      if (document.hidden) return;
      handleNext();
    }, 5000);
    return () => clearInterval(timer);
  }, [currentIndex, banners.length]);

  const handleNext = () => {
    if (banners.length <= 1) return;
    setDirection(1);
    setCurrentIndex((prev) => (prev + 1) % banners.length);
  };

  const handlePrev = () => {
    if (banners.length <= 1) return;
    setDirection(-1);
    setCurrentIndex((prev) => (prev - 1 + banners.length) % banners.length);
  };

  const slideVariants = {
    enter: (direction: number) => ({
      x: direction > 0 ? 1000 : -1000,
      opacity: 0
    }),
    center: {
      zIndex: 1,
      x: 0,
      opacity: 1
    },
    exit: (direction: number) => ({
      zIndex: 0,
      x: direction < 0 ? 1000 : -1000,
      opacity: 0
    })
  };

  if (loading) {
    return (
      <div className="container px-4 md:px-6 py-5 md:py-8">
        <div className="aspect-[16/10] sm:aspect-[16/8] lg:aspect-[16/6] w-full rounded-2xl md:rounded-[2.5rem] bg-muted animate-pulse flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary/30" />
        </div>
      </div>
    );
  }

  const currentBanner = banners[currentIndex];

  return (
    <section className="container px-4 md:px-6 py-5 md:py-8 relative group">
      <div className="relative aspect-[16/10] sm:aspect-[16/8] lg:aspect-[16/6] min-h-[220px] max-h-[450px] overflow-hidden rounded-2xl md:rounded-[2.5rem] shadow-2xl bg-muted touch-pan-y">
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.div
            key={currentBanner.id}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.12}
            onDragEnd={(_, info) => {
              if (info.offset.x < -50) handleNext();
              if (info.offset.x > 50) handlePrev();
            }}
            transition={{
              x: { type: "spring", stiffness: 300, damping: 30 },
              opacity: { duration: 0.2 }
            }}
            className="absolute inset-0"
          >
            {/* Background Image */}
            <div 
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url(${currentBanner.image_url})` }}
            >
              {/* Overlay Gradient */}
              <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-black/5 md:from-black/65 md:via-black/20" />
            </div>

            {/* Content */}
            <div className="relative z-10 h-full flex flex-col justify-end md:justify-center px-5 pb-12 sm:px-8 sm:pb-14 md:px-16 md:pb-0 space-y-2 md:space-y-5">
              {currentBanner.title && (
                <motion.h2 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="max-w-[14ch] text-2xl sm:text-3xl md:text-5xl lg:text-6xl font-black text-white leading-[1.05] tracking-tighter"
                >
                  {currentBanner.title}
                </motion.h2>
              )}
              {currentBanner.subtitle && (
                <motion.p
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="hidden sm:block text-base md:text-xl text-white/90 max-w-lg font-medium line-clamp-2"
                >
                  {currentBanner.subtitle}
                </motion.p>
              )}
              {currentBanner.link_url && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                >
                  <Button 
                    className="bg-white text-black hover:bg-white/90 font-black rounded-2xl h-14 px-8 group shadow-glow"
                    onClick={() => handleBannerClick(currentBanner.link_url)}
                  >
                    {currentBanner.button_text || "Ver Mais"}
                    <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </motion.div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Navigation Arrows */}
        {banners.length > 1 && (
          <div className="absolute inset-0 flex items-center justify-between px-4 opacity-0 group-hover:opacity-100 transition-opacity z-20">
            <button
              onClick={handlePrev}
              aria-label="Banner anterior"
              className="w-12 h-12 flex items-center justify-center rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-white hover:bg-white hover:text-black transition-all"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              onClick={handleNext}
              aria-label="Próximo banner"
              className="w-12 h-12 flex items-center justify-center rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-white hover:bg-white hover:text-black transition-all"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>
        )}

        {/* Indicators */}
        {banners.length > 1 && (
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-2 z-20">
            {banners.map((_, i) => (
              <button
                key={i}
                aria-label={`Mostrar banner ${i + 1}`}
                aria-current={i === currentIndex ? "true" : undefined}
                onClick={() => {
                  setDirection(i > currentIndex ? 1 : -1);
                  setCurrentIndex(i);
                }}
                className={`h-2 rounded-full transition-all duration-300 ${
                  i === currentIndex ? "w-8 bg-white" : "w-2 bg-white/40 hover:bg-white/60"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default HomeBannerCarousel;
