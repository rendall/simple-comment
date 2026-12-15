export const sessionClaim = user => {
  const iat = Math.floor(Date.now() / 1000)
  return { user, iat, exp: iat + 3600 }
}
