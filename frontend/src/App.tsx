import  { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Play, UploadCloud, Terminal, Server, CheckCircle, XCircle, Loader, ExternalLink } from 'lucide-react';

const API_BASE = '/api/deployments';

interface Deployment {
  id: string;
  repoUrl: string;
  status: 'pending' | 'building' | 'deploying' | 'running' | 'failed';
  imageTag: string;
  createdAt: string;
}

export default function App() {
  const [repoUrl, setRepoUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [activeDeployment, setActiveDeployment] = useState<string | null>(null);

  const queryClient = useQueryClient();

  // Poll deployments
  const { data: deployments = [] } = useQuery<Deployment[]>({
    queryKey: ['deployments'],
    queryFn: async () => {
      const res = await axios.get(API_BASE);
      return res.data;
    },
    refetchInterval: 3000,
  });

  const createDeploy = useMutation({
    mutationFn: async () => {
      const formData = new FormData();
      if (file) {
        formData.append('project', file);
      } else if (repoUrl) {
        formData.append('repoUrl', repoUrl);
      } else {
        throw new Error('Provide a repo URL or upload a file.');
      }
      
      const res = await axios.post(API_BASE, formData);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deployments'] });
      setRepoUrl('');
      setFile(null);
    }
  });

  return (
    <div className="min-h-screen p-8 max-w-4xl mx-auto space-y-12">
      <header className="flex items-center space-x-4 border-b border-black pb-6">
        <Server className="w-8 h-8 text-black" />
        <h1 className="text-2xl font-light uppercase tracking-widest text-black">
          Brimble
        </h1>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
        <div className="space-y-8">
          {/* Create Form */}
          <div className="space-y-6">
            <h2 className="text-sm font-bold uppercase tracking-tight">New Deployment</h2>
            
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-black">GitHub URL</label>
                <input 
                  type="text" 
                  value={repoUrl}
                  onChange={e => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/..."
                  className="w-full bg-white border border-black px-3 py-2 text-sm outline-none focus:bg-gray-50 transition"
                />
              </div>

              <div className="text-[10px] font-bold uppercase text-center py-2">-- Or --</div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-black">Local Project</label>
                <div className="border border-black border-dashed p-8 text-center hover:bg-gray-50 transition cursor-pointer relative">
                  <input 
                    type="file" 
                    onChange={e => setFile(e.target.files?.[0] || null)}
                    className="absolute inset-0 opacity-0 cursor-pointer" 
                    id="file-upload" 
                  />
                  <div className="flex flex-col items-center">
                    <UploadCloud className="w-6 h-6 text-black mb-2" />
                    <span className="text-xs">{file ? file.name : "Choose zip file"}</span>
                  </div>
                </div>
              </div>

              <button 
                onClick={() => createDeploy.mutate()}
                disabled={createDeploy.isPending}
                className="w-full bg-black text-white text-xs font-bold uppercase py-3 hover:bg-gray-800 transition flex items-center justify-center space-x-2 disabled:opacity-30"
              >
                {createDeploy.isPending ? <Loader className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                <span>Run Deployment</span>
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-8">
          {/* Deployments List */}
          <div className="space-y-6">
            <h2 className="text-sm font-bold uppercase tracking-tight">Active Tasks</h2>
            
            <div className="border border-black divide-y divide-black max-h-[300px] overflow-y-auto">
              {deployments.length === 0 ? (
                <div className="p-8 text-center text-xs italic">No active deployments.</div>
              ) : (
                deployments.map(d => (
                  <div 
                    key={d.id} 
                    onClick={() => setActiveDeployment(d.id)}
                    className={`p-4 cursor-pointer transition ${activeDeployment === d.id ? 'bg-black text-white' : 'hover:bg-gray-50'}`}
                  >
                    <div className="flex justify-between items-center">
                      <div className="flex items-center space-x-3">
                        <StatusIcon status={d.status} active={activeDeployment === d.id} />
                        <div className="truncate max-w-[150px]">
                          <div className="text-[10px] font-bold uppercase mb-0.5">{d.id}</div>
                          <div className={`text-[10px] opacity-70 truncate`}>{d.repoUrl || 'Local Upload'}</div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <span className="text-[9px] font-bold uppercase border border-current px-1.5 py-0.5">{d.status}</span>
                        {d.status === 'running' && (
                          <a 
                            href={`http://${d.imageTag}.localhost`} 
                            target="_blank" 
                            rel="noreferrer"
                            onClick={e => e.stopPropagation()}
                            className={`p-1 border border-current transition ${activeDeployment === d.id ? 'hover:bg-white hover:text-black' : 'hover:bg-black hover:text-white'}`}
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Logs */}
          <div className={`border border-black flex flex-col h-[300px] transition ${activeDeployment ? 'opacity-100' : 'opacity-20 pointer-events-none'}`}>
            <div className="px-4 py-2 border-b border-black flex items-center space-x-2 bg-gray-50">
              <Terminal className="w-3 h-3 text-black" />
              <span className="text-[10px] font-bold uppercase">Logs {activeDeployment ? `• ${activeDeployment.slice(0, 8)}` : ''}</span>
            </div>
            <LogViewer deploymentId={activeDeployment || ''} />
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusIcon({ status, active }: { status: string, active: boolean }) {
  const colorClass = active ? 'text-white' : 'text-black';
  switch (status) {
    case 'running': return <CheckCircle className={`w-4 h-4 ${colorClass}`} />;
    case 'failed': return <XCircle className={`w-4 h-4 ${colorClass}`} />;
    case 'pending': 
    case 'building':
    case 'deploying': return <Loader className={`w-4 h-4 ${colorClass} animate-spin`} />;
    default: return <Server className={`w-4 h-4 ${colorClass}`} />;
  }
}

function LogViewer({ deploymentId }: { deploymentId: string }) {
  const [logs, setLogs] = useState<string[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!deploymentId) return;
    setLogs([]);
    
    const eventSource = new EventSource(`${API_BASE}/${deploymentId}/logs`);
    
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setLogs(prev => [...prev, data.message]);
      } catch (err) {}
    };

    return () => {
      eventSource.close();
    };
  }, [deploymentId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [logs]);

  return (
    <div className="p-4 overflow-y-auto flex-1 font-mono text-[10px] text-black leading-relaxed">
      {logs.length === 0 ? (
        <div className="opacity-30 italic">No logs available for this session.</div>
      ) : (
        logs.map((log, i) => (
          <div key={i} className={log.includes('[ERROR]') ? 'font-bold underline' : ''}>
            {log}
          </div>
        ))
      )}
      <div ref={bottomRef} />
    </div>
  );
}

