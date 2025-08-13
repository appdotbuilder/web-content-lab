import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { trpc } from '@/utils/trpc';
import { useState, useEffect, useCallback } from 'react';
import type { CreateCrawlerRequestInput, CrawlerResponse, HttpHeader } from '../../../server/src/schema';

export function WebCrawlerPage() {
  const [crawlerRequests, setCrawlerRequests] = useState<CrawlerResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [customHeaders, setCustomHeaders] = useState<HttpHeader[]>([]);
  const [newHeaderName, setNewHeaderName] = useState('');
  const [newHeaderValue, setNewHeaderValue] = useState('');

  const [formData, setFormData] = useState<CreateCrawlerRequestInput>({
    url: '',
    user_agent: '',
    respect_robots_txt: true,
    custom_headers: []
  });

  const loadCrawlerRequests = useCallback(async () => {
    try {
      const result = await trpc.getCrawlerRequests.query();
      setCrawlerRequests(result);
    } catch (error) {
      console.error('Failed to load crawler requests:', error);
    }
  }, []);

  useEffect(() => {
    loadCrawlerRequests();
  }, [loadCrawlerRequests]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const requestData = {
        ...formData,
        user_agent: formData.user_agent || undefined,
        custom_headers: customHeaders
      };
      
      const response = await trpc.createCrawlerRequest.mutate(requestData);
      setCrawlerRequests((prev: CrawlerResponse[]) => [response, ...prev]);
      
      // Reset form
      setFormData({
        url: '',
        user_agent: '',
        respect_robots_txt: true,
        custom_headers: []
      });
      setCustomHeaders([]);
    } catch (error) {
      console.error('Failed to create crawler request:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const addCustomHeader = () => {
    if (newHeaderName.trim() && newHeaderValue.trim()) {
      setCustomHeaders((prev: HttpHeader[]) => [
        ...prev,
        { name: newHeaderName.trim(), value: newHeaderValue.trim() }
      ]);
      setNewHeaderName('');
      setNewHeaderValue('');
    }
  };

  const removeCustomHeader = (index: number) => {
    setCustomHeaders((prev: HttpHeader[]) => prev.filter((_, i) => i !== index));
  };

  const getStatusBadgeVariant = (statusCode: number | null) => {
    if (!statusCode) return 'secondary';
    if (statusCode >= 200 && statusCode < 300) return 'default';
    if (statusCode >= 300 && statusCode < 400) return 'secondary';
    if (statusCode >= 400 && statusCode < 500) return 'destructive';
    return 'destructive';
  };

  return (
    <div className="space-y-6">
      {/* Input Form */}
      <Card className="shadow-lg border-0 bg-white">
        <CardHeader className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-t-lg">
          <CardTitle className="text-2xl">🕷️ Web Crawler Configuration</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="url" className="text-sm font-medium">Target URL</Label>
              <Input
                id="url"
                type="url"
                placeholder="https://example.com"
                value={formData.url}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setFormData((prev: CreateCrawlerRequestInput) => ({ ...prev, url: e.target.value }))
                }
                required
                className="h-12"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="user_agent" className="text-sm font-medium">User-Agent String</Label>
              <Input
                id="user_agent"
                placeholder="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36..."
                value={formData.user_agent}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setFormData((prev: CreateCrawlerRequestInput) => ({ ...prev, user_agent: e.target.value }))
                }
                className="h-12"
              />
            </div>

            <div className="flex items-center space-x-3 p-4 bg-gray-50 rounded-lg">
              <Switch
                id="robots_txt"
                checked={formData.respect_robots_txt}
                onCheckedChange={(checked: boolean) =>
                  setFormData((prev: CreateCrawlerRequestInput) => ({ ...prev, respect_robots_txt: checked }))
                }
              />
              <Label htmlFor="robots_txt" className="text-sm font-medium">
                Respect robots.txt directives
              </Label>
            </div>

            {/* Custom Headers Section */}
            <div className="space-y-4">
              <Label className="text-sm font-medium">Custom HTTP Headers</Label>
              
              {customHeaders.length > 0 && (
                <div className="space-y-2">
                  {customHeaders.map((header: HttpHeader, index: number) => (
                    <div key={index} className="flex items-center space-x-2 p-3 bg-gray-50 rounded-lg">
                      <Badge variant="secondary" className="font-mono">
                        {header.name}: {header.value}
                      </Badge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeCustomHeader(index)}
                        className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      >
                        ✕
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex space-x-2">
                <Input
                  placeholder="Header name (e.g., Referer)"
                  value={newHeaderName}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewHeaderName(e.target.value)}
                  className="flex-1"
                />
                <Input
                  placeholder="Header value"
                  value={newHeaderValue}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewHeaderValue(e.target.value)}
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={addCustomHeader}
                  disabled={!newHeaderName.trim() || !newHeaderValue.trim()}
                >
                  Add
                </Button>
              </div>
            </div>

            <Button 
              type="submit" 
              disabled={isLoading} 
              className="w-full h-12 text-lg bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700"
            >
              {isLoading ? '🔄 Crawling...' : '🚀 Start Crawling'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Results Section */}
      {crawlerRequests.length === 0 ? (
        <Card className="shadow-lg border-0">
          <CardContent className="p-8 text-center">
            <div className="text-6xl mb-4">🕸️</div>
            <p className="text-gray-500 text-lg">No crawler requests yet. Start your first crawl above!</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-gray-800">📊 Crawl Results</h2>
          {crawlerRequests.map((request: CrawlerResponse) => (
            <Card key={request.id} className="shadow-lg border-0 bg-white">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <Badge variant={getStatusBadgeVariant(request.status_code)}>
                      {request.status_code || 'N/A'}
                    </Badge>
                    <Badge variant="outline" className="font-mono">
                      {request.content_type || 'unknown'}
                    </Badge>
                  </div>
                  <span className="text-sm text-gray-500">
                    {request.created_at.toLocaleDateString()} {request.created_at.toLocaleTimeString()}
                  </span>
                </div>
                <p className="font-mono text-sm text-blue-600 break-all">{request.url}</p>
              </CardHeader>
              <CardContent className="space-y-4">
                {request.error_message && (
                  <Alert variant="destructive">
                    <AlertDescription>{request.error_message}</AlertDescription>
                  </Alert>
                )}
                
                {request.user_agent && (
                  <div>
                    <Label className="text-xs font-medium text-gray-500">USER AGENT</Label>
                    <p className="font-mono text-sm bg-gray-50 p-2 rounded">{request.user_agent}</p>
                  </div>
                )}

                {request.custom_headers.length > 0 && (
                  <div>
                    <Label className="text-xs font-medium text-gray-500">CUSTOM HEADERS</Label>
                    <div className="space-y-1 mt-1">
                      {request.custom_headers.map((header: HttpHeader, index: number) => (
                        <Badge key={index} variant="secondary" className="font-mono mr-2">
                          {header.name}: {header.value}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center space-x-4 text-sm text-gray-500">
                  <span>Robots.txt: {request.respect_robots_txt ? '✅ Respected' : '❌ Ignored'}</span>
                </div>

                <Separator />

                {request.content && (
                  <div>
                    <Label className="text-xs font-medium text-gray-500">FETCHED CONTENT</Label>
                    <ScrollArea className="h-64 mt-2 p-4 bg-gray-50 rounded-lg border">
                      <pre className="text-xs font-mono text-gray-700 whitespace-pre-wrap break-all">
                        {request.content}
                      </pre>
                    </ScrollArea>
                  </div>
                )}

                {request.response_headers && Object.keys(request.response_headers).length > 0 && (
                  <div>
                    <Label className="text-xs font-medium text-gray-500">RESPONSE HEADERS</Label>
                    <ScrollArea className="h-32 mt-2 p-3 bg-gray-50 rounded-lg border">
                      <div className="space-y-1">
                        {Object.entries(request.response_headers).map(([key, value]: [string, string]) => (
                          <div key={key} className="font-mono text-xs">
                            <span className="text-blue-600">{key}:</span> <span className="text-gray-700">{value}</span>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}