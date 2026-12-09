import { ProtectedRoute } from "@/components/ProtectedRoute";
import { ErrorCard } from "@/components/ui/error-card";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { PERMISSION } from "@/lib/permissions";
import { createFileRoute } from "@tanstack/react-router";
import { HelpCircle, Loader2, UserPlus, Users } from "lucide-react";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/")({ component: App });

interface Statistics {
  activeUsers: number;
  activeQuestions: number;
  usersCreatedLastWeek: number;
}

function App() {
  const [statistics, setStatistics] = useState<Statistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStatistics = async () => {
      try {
        const response = await fetchWithAuth("/api/statistics");
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "İstatistikler alınamadı");
        }
        const data = await response.json();
        setStatistics(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Bir hata oluştu");
      } finally {
        setLoading(false);
      }
    };

    fetchStatistics();
  }, []);

  const stats = [
    {
      icon: Users,
      label: "Aktif kullanıcılar",
      value: statistics?.activeUsers,
      description: "Sistemdeki toplam aktif kullanıcı",
    },
    {
      icon: HelpCircle,
      label: "Aktif sorular",
      value: statistics?.activeQuestions,
      description: "Mevcut toplam aktif soru",
    },
    {
      icon: UserPlus,
      label: "Yeni kullanıcılar",
      value: statistics?.usersCreatedLastWeek,
      description: "Son 7 günde oluşturulan kullanıcılar",
    },
  ];

  return (
    <ProtectedRoute permission={PERMISSION.statisticsRead}>
      <div className="min-h-screen p-4 sm:p-6">
        <header className="mb-6">
          <Heading>elek admin</Heading>
          <p className="mt-1 text-sm text-ink-soft">elek platformuna genel bakış</p>
        </header>

        {error && <ErrorCard error={error} className="mb-6" />}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stats.map((stat) => (
            <Card key={stat.label} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-ink-soft">{stat.label}</span>
                <stat.icon className="size-4 text-ink-faint" />
              </div>
              <div className="mt-3 flex h-9 items-center">
                {loading ? (
                  <Loader2 className="size-5 animate-spin text-ink-faint" />
                ) : (
                  <span className="text-3xl font-semibold tabular-nums text-ink">
                    {(stat.value ?? 0).toLocaleString("tr-TR")}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-ink-faint">{stat.description}</p>
            </Card>
          ))}
        </div>
      </div>
    </ProtectedRoute>
  );
}

export default App;
