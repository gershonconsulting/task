import { getCurrentUser, type CurrentUser } from '@/lib/currentUser'

/** First line of every server action that changes projects or tasks (the middleware blocks clients too). */
export async function assertTeam(): Promise<CurrentUser> {
  const user = await getCurrentUser()
  if (user.role === 'client') throw new Error('Not allowed')
  return user
}
