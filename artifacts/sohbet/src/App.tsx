import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ChatPage from "@/pages/ChatPage";
import RulesPage from "@/pages/RulesPage";
import TermsPage from "@/pages/TermsPage";
import PrivacyPage from "@/pages/PrivacyPage";
import AboutPage from "@/pages/AboutPage";
import IntroPage from "@/pages/IntroPage";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 10000 } },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={ChatPage} />
      <Route path="/kurallar" component={RulesPage} />
      <Route path="/kullanim-sozlesmesi" component={TermsPage} />
      <Route path="/gizlilik-politikasi" component={PrivacyPage} />
      <Route path="/site-tanitimi" component={IntroPage} />
      <Route path="/hakkimizda" component={AboutPage} />
    </Switch>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <Router />
      </WouterRouter>
    </QueryClientProvider>
  );
}
