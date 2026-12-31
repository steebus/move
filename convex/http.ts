import { httpRouter } from 'convex/server'
import { auth } from './auth'
import { handle, notAllowed } from './mcp'
import { register, resourceMetadata, serverMetadata, token } from './oauth'

const http = httpRouter()
auth.addHttpRoutes(http)

// MCP: agents talk to /mcp, and sign in through the rest.
http.route({ path: '/mcp', method: 'POST', handler: handle })
http.route({ path: '/mcp', method: 'GET', handler: notAllowed }) // no event stream: every reply is a plain response
http.route({ path: '/mcp', method: 'DELETE', handler: notAllowed }) // nor sessions to end
http.route({ path: '/.well-known/oauth-protected-resource', method: 'GET', handler: resourceMetadata })
http.route({ path: '/.well-known/oauth-protected-resource/mcp', method: 'GET', handler: resourceMetadata })
http.route({ path: '/.well-known/oauth-authorization-server', method: 'GET', handler: serverMetadata })
http.route({ path: '/oauth/register', method: 'POST', handler: register })
http.route({ path: '/oauth/token', method: 'POST', handler: token })
export default http
