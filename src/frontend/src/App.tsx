import { Toaster } from "@/components/ui/sonner";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AirTouchApp } from "./components/AirTouchApp";

const queryClient = new QueryClient();

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen bg-background grid-bg flex items-start justify-center py-0 md:py-8">
        <AirTouchApp />
      </div>
      <Toaster position="top-center" />
    </QueryClientProvider>
  );
}
