import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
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
          throw new Error(errorData.error || "Failed to fetch statistics");
        }
        const data = await response.json();
        setStatistics(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setLoading(false);
      }
    };

    fetchStatistics();
  }, []);

  const stats = [
    {
      icon: <Users className="w-8 h-8 text-blue-400" />,
      title: "Active Users",
      value: statistics?.activeUsers ?? 0,
      description: "Total active users in the system",
    },
    {
      icon: <HelpCircle className="w-8 h-8 text-green-400" />,
      title: "Active Questions",
      value: statistics?.activeQuestions ?? 0,
      description: "Total active questions available",
    },
    {
      icon: <UserPlus className="w-8 h-8 text-purple-400" />,
      title: "New Users (Last Week)",
      value: statistics?.usersCreatedLastWeek ?? 0,
      description: "Users created in the past 7 days",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
      <section className="relative py-20 px-6 text-center overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/20 via-blue-500/10 to-purple-500/20 dark:from-cyan-500/10 dark:via-blue-500/10 dark:to-purple-500/10"></div>
        <div className="relative max-w-5xl mx-auto">
          <h1 className="text-6xl md:text-7xl font-black text-gray-900 dark:text-white mb-6">
            <span className="bg-gradient-to-r from-cyan-500 to-blue-500 bg-clip-text text-transparent">
              elek admin
            </span>
          </h1>

        </div>
      </section>

  <section className="py-16 px-6 max-w-7xl mx-auto">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
            <span className="ml-2 text-gray-400">Loading statistics...</span>
          </div>
        ) : error ? (
          <Card className="bg-white/90 border-slate-200 shadow-md dark:bg-slate-800/50 dark:border-slate-700 max-w-2xl mx-auto">
            <CardHeader>
              <CardTitle className="text-red-400">
                Error Loading Statistics
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600 dark:text-gray-400">{error}</p>
              <Button
                onClick={() => window.location.reload()}
                className="mt-4"
                variant="outline"
              >
                Retry
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {stats.map((stat, index) => (
              <Card
                key={index}
                className="bg-white shadow-sm border-slate-200 dark:bg-slate-800/50 dark:border-slate-700"
              >
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-300">
                    {stat.title}
                  </CardTitle>
                  {stat.icon}
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
                    {stat.value.toLocaleString()}
                  </div>
                  <CardDescription className="text-gray-600 dark:text-gray-400">
                    {stat.description}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Quick Actions */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          <Card className="bg-white shadow-sm border-slate-200 dark:bg-slate-800/50 dark:border-slate-700">
            <CardHeader>
              <CardTitle className="text-gray-900 dark:text-white">Manage Users</CardTitle>
              <CardDescription className="text-gray-600 dark:text-gray-400">
                View, edit, and manage user accounts
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild className="w-full">
                <a href="/users">Go to Users</a>
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-white shadow-sm border-slate-200 dark:bg-slate-800/50 dark:border-slate-700">
            <CardHeader>
              <CardTitle className="text-gray-900 dark:text-white">Manage Questions</CardTitle>
              <CardDescription className="text-gray-600 dark:text-gray-400">
                View, edit, and manage questions
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" className="w-full">
                <a href="/questions">Go to Questions</a>
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}

export default App;
