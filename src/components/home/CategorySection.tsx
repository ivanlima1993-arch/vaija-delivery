import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DISPLAY_CATEGORIES } from "@/constants/categories";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";

const categories = DISPLAY_CATEGORIES.slice(0, 12);

const categoryImages: Record<string, string> = {
  restaurant: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=500&q=85",
  market: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=500&q=85",
  pharmacy: "https://images.unsplash.com/photo-1586015555751-63bb77f4322a?auto=format&fit=crop&w=500&q=85",
  "real-estate": "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=500&q=85",
  gas: "https://images.unsplash.com/photo-1625759161128-3fef8fefb768?auto=format&fit=crop&w=500&q=85",
  "fast-food": "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=500&q=85",
  drinks: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=500&q=85",
  pizza: "https://images.unsplash.com/photo-1579751626657-72bc17010498?auto=format&fit=crop&w=500&q=85",
  bakery: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=500&q=85",
  butcher: "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?auto=format&fit=crop&w=500&q=85",
  fashion: "https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=500&q=85",
  water: "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=500&q=85",
};

const CategorySection = () => {
  return (
    <section className="py-10 md:py-12 bg-transparent">
      <div className="container">
        <div className="flex items-end justify-between mb-8">
          <div className="text-white">
            <h2 className="font-display text-3xl font-black tracking-tight">O que você busca?</h2>
            <p className="text-white/70 mt-1">Navegue pelas melhores opções da sua região</p>
          </div>
          <Link
            to="/categorias"
            className="group flex items-center gap-1 text-sm font-bold text-white hover:opacity-80 transition-opacity"
          >
            Ver tudo
            <motion.span animate={{ x: [0, 4, 0] }} transition={{ repeat: Infinity, duration: 1.5 }}>
              →
            </motion.span>
          </Link>
        </div>

        <Carousel
          opts={{ align: "start", containScroll: "trimSnaps", dragFree: true, loop: false }}
          className="w-full"
        >
          <CarouselContent className="-ml-3 md:-ml-4">
              {categories.map((category, index) => {
                const categoryLink = category.id === "real-estate"
                  ? "/imoveis"
                  : `/categorias/${category.id}`;

                return (
                  <CarouselItem
                    key={category.id}
                    className="pl-3 md:pl-4 basis-[31%] sm:basis-[24%] md:basis-[18%] lg:basis-[15.5%]"
                  >
                    <motion.div
                      initial={{ opacity: 0, y: 16 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.35, delay: index * 0.035 }}
                    >
                      <Link
                        to={categoryLink}
                        className="group block rounded-2xl md:rounded-[28px] overflow-hidden bg-card text-card-foreground shadow-soft hover:shadow-elevated transition-all duration-300 hover:-translate-y-1"
                      >
                        <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                          <img
                            src={categoryImages[category.id]}
                            alt=""
                            loading="lazy"
                            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
                          <div className={`absolute bottom-2 left-2 w-9 h-9 md:w-11 md:h-11 rounded-full ${category.color} flex items-center justify-center border-2 border-white/90 shadow-lg backdrop-blur-sm`}>
                            <category.icon className="w-4 h-4 md:w-5 md:h-5" />
                          </div>
                        </div>
                        <div className="px-2 py-3 md:px-3 md:py-4">
                          <span className="block text-[12px] md:text-sm font-black text-center leading-tight min-h-8 md:min-h-10 flex items-center justify-center">
                            {category.name}
                          </span>
                        </div>
                      </Link>
                    </motion.div>
                  </CarouselItem>
                );
              })}
          </CarouselContent>

          <CarouselPrevious
              variant="secondary"
              className="hidden sm:flex -left-5 h-11 w-11 border border-white/30 bg-white text-foreground shadow-xl hover:bg-white disabled:opacity-30"
          >
              <ChevronLeft className="h-5 w-5" />
          </CarouselPrevious>
          <CarouselNext
              variant="secondary"
              className="hidden sm:flex -right-5 h-11 w-11 border border-white/30 bg-white text-foreground shadow-xl hover:bg-white disabled:opacity-30"
          >
              <ChevronRight className="h-5 w-5" />
          </CarouselNext>
        </Carousel>
      </div>
    </section>
  );
};

export default CategorySection;
