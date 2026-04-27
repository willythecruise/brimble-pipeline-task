export interface Deployment {
  id: string;
  repoUrl: string;
  status: 'pending' | 'building' | 'deploying' | 'running' | 'failed';
  imageTag: string;
  createdAt: string;
}
