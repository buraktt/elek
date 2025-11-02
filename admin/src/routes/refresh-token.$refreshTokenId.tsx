import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/refresh-token/$refreshTokenId')({
  component: RouteComponent,
})

function RouteComponent() {
  return <div>Hello "/refresh-token/$refreshTokenId"!</div>
}
