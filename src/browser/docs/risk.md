# Browser - risk

| Risk | Mitigation |
|------|-----------|
| A page reaches a host outside the entry | The context route and the WebSocket route check `isHostAllowed` before any request leaves |
| State leaks between runs | Each run uses a new browser and a new context with service workers blocked |
| A hung page holds a worker | The navigation timeout comes from the request. `runDiscovery` caps it at 120,000 ms |
