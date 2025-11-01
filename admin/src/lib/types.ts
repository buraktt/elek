export interface Identity {
  _id: string;
  provider: string;
  identity: string;
  user: string;
  data?: any;
  createdAt: string;
  updatedAt: string;
}
