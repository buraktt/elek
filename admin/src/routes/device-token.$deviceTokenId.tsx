import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/device-token/$deviceTokenId')({
  component: RouteComponent,
})

function RouteComponent() {
  return <div>Hello "/device-token/$deviceTokenId"!</div>
}
