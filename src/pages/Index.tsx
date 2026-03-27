import { useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { Loader2, LogOut, Package, ShoppingCart, BarChart3, ArrowRight} from "lucide-react";

const Index = () => {
  const { user, loading, signOut, isAuthenticated, isSalesperson } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      navigate("/auth");
    }
  }, [loading, isAuthenticated, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const navCards = [
    {
      title: "Inventory",
      description: "Add, edit, and manage your products and stock levels",
      icon: Package,
      path: "/inventory",
      cta: "Manage Products",
      accent: "from-emerald-500/10 to-emerald-600/5 dark:from-emerald-500/20 dark:to-emerald-600/10",
      iconColor: "text-emerald-600 dark:text-emerald-400",
    },
    {
      title: "Sales",
      description: "Record new sales, scan barcodes, and track transactions",
      icon: ShoppingCart,
      path: "/sales",
      cta: "Record Sale",
      accent: "from-blue-500/10 to-blue-600/5 dark:from-blue-500/20 dark:to-blue-600/10",
      iconColor: "text-blue-600 dark:text-blue-400",
    },
    {
      title: "Dashboard",
      description: "View revenue reports, top products, and analytics",
      icon: BarChart3,
      path: "/dashboard",
      cta: "View Reports",
      accent: "from-violet-500/10 to-violet-600/5 dark:from-violet-500/20 dark:to-violet-600/10",
      iconColor: "text-violet-600 dark:text-violet-400",
    },
  ];

  const visibleCards = isSalesperson
    ? navCards.filter((c) => c.path === "/sales")
    : navCards;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight">CANY</h1>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground hidden sm:inline">
              {user?.email}
            </span>
            <Button variant="outline" size="sm" onClick={signOut}>
              <LogOut className="h-4 w-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      {/* Hero section */}
      <main className="container mx-auto px-4 py-10">
        <div className="mb-10">
          <h2 className="text-3xl font-bold tracking-tight mb-2">
            Welcome back
          </h2>
          <p className="text-muted-foreground text-lg">
            What would you like to do today?
          </p>
        </div>

        {/* Navigation Cards */}
        <div className={`grid grid-cols-1 ${isSalesperson ? '' : 'md:grid-cols-3'} gap-6`}>
          {visibleCards.map((card) => (
            <Link key={card.path} to={card.path} className="group">
              <Card className="h-full transition-all duration-200 hover:shadow-lg hover:-translate-y-1 border-border/60">
                <CardHeader className={`bg-gradient-to-br ${card.accent} rounded-t-lg`}>
                  <div className="flex items-center justify-between">
                    <card.icon className={`h-8 w-8 ${card.iconColor}`} />
                    <ArrowRight className="h-5 w-5 text-muted-foreground opacity-0 -translate-x-2 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0" />
                  </div>
                  <CardTitle className="text-lg mt-3">{card.title}</CardTitle>
                  <CardDescription>{card.description}</CardDescription>
                </CardHeader>
                <CardContent className="pt-4">
                  <span className="text-sm font-medium text-primary group-hover:underline">
                    {card.cta} →
                  </span>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
};

export default Index;