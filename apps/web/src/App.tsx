import { routeTree } from "@/routeTree.gen"
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { PesoLoader } from "@/components/peso-loader"

const router = createRouter ({
  routeTree,
  defaultPendingComponent: () => <PesoLoader />,
  // Show the loader if a route takes longer than 150ms (default is 1s),
  // and keep it up at least 600ms so it doesn't flash.
  defaultPendingMs: 150,
  defaultPendingMinMs: 600,
});

declare module "@tanstack/react-router"{
  interface Register {
    router: typeof router;  
  }
}

export default function App() {

  return (
    <RouterProvider router={router}/>
  )
}
