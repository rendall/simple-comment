import { getBackendEnv } from "./env"
import { MongodbService } from "./MongodbService"
import type { AbstractNotificationService } from "./AbstractNotificationService"

let shared: MongodbService | undefined

// Standalone initializes the application before accepting requests. Separate
// function bundles still construct only the services each endpoint needs.
export const getHandlerService = (
  notifications?: () => AbstractNotificationService | undefined
) => {
  if (shared) return shared
  const { dbConnectionString, databaseName } = getBackendEnv()
  return new MongodbService(dbConnectionString, databaseName, notifications?.())
}

export const shareHandlerService = (service: MongodbService) => {
  shared = service
}
