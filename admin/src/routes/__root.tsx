import { TanStackDevtools } from "@tanstack/react-devtools";
import {
    HeadContent,
    Scripts,
    createRootRoute,
    useLocation,
} from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";

import Header from "../components/Header";
import { ProtectedRoute } from "../components/ProtectedRoute";
import { AuthProvider, useAuth } from "../contexts/AuthContext";

import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        title: "TanStack Start Starter",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),

  shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <AuthProvider>
          <RootLayout>{children}</RootLayout>
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  );
}

function RootLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();

  // Show login page without header for login route and unauthenticated users
  const isLoginPage = location.pathname === "/login";

  if (!user && !isLoginPage) {
    return <ProtectedRoute>{children}</ProtectedRoute>;
  }

  return (
    <>
      {!isLoginPage && <Header />}
      <main className={`${!isLoginPage ? 'lg:ml-80' : ''}`}>
        {children}
      </main>
      <TanStackDevtools
        config={{
          position: "bottom-right",
        }}
        plugins={[
          {
            name: "Tanstack Router",
            render: <TanStackRouterDevtoolsPanel />,
          },
        ]}
      />
    </>
  );
}
