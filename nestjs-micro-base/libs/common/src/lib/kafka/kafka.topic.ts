export enum KafkaTopic {
  // User lifecycle domain events
  USER_LOGGED_IN = 'user.logged.in',
  USER_LOGGED_OUT = 'user.logged.out',
  USER_REGISTERED = 'user.registered',
  USER_ACTIVATED = 'user.activated',
  USER_UPDATED = 'user.updated',
  USER_DELETED = 'user.deleted',
  USER_PASSWORD_CHANGED = 'user.password.changed',
  USER_PROFILE_UPDATED = 'user.profile.updated',
}
