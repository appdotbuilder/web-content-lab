import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { trpc } from '@/utils/trpc';
import { useState, useEffect, useCallback } from 'react';
import type { CreateLabTestRequestInput, LabTestResponse, SecurityLevel } from '../../../server/src/schema';

export function LabTestPage() {
  const [labTestRequests, setLabTestRequests] = useState<LabTestResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const [formData, setFormData] = useState<CreateLabTestRequestInput>({
    url: '',
    security_level: 'medium'
  });

  const loadLabTestRequests = useCallback(async () => {
    try {
      const result = await trpc.getLabTestRequests.query();
      setLabTestRequests(result);
    } catch (error) {
      console.error('Failed to load lab test requests:', error);
    }
  }, []);

  useEffect(() => {
    loadLabTestRequests();
  }, [loadLabTestRequests]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const response = await trpc.createLabTestRequest.mutate(formData);
      setLabTestRequests((prev: LabTestResponse[]) => [response, ...prev]);
      
      // Reset form
      setFormData({
        url: '',
        security_level: 'medium'
      });
    } catch (error) {
      console.error('Failed to create lab test request:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getSecurityLevelInfo = (level: SecurityLevel) => {
    const info = {
      low: { color: 'bg-yellow-500', emoji: '🟡', desc: 'Minimal restrictions, most external resources allowed' },
      medium: { color: 'bg-orange-500', emoji: '🟠', desc: 'Balanced security, some scripts and resources blocked' },
      high: { color: 'bg-red-500', emoji: '🔴', desc: 'High security, most scripts and external resources blocked' },
      strict: { color: 'bg-purple-500', emoji: '🟣', desc: 'Maximum security, basic HTML only, all scripts blocked' }
    };
    return info[level];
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
        <CardHeader className="bg-gradient-to-r from-purple-500 to-pink-600 text-white rounded-t-lg">
          <CardTitle className="text-2xl">🧪 Lab Test Configuration</CardTitle>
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
                  setFormData((prev: CreateLabTestRequestInput) => ({ ...prev, url: e.target.value }))
                }
                required
                className="h-12"
              />
            </div>

            <div className="space-y-3">
              <Label className="text-sm font-medium">Security Level</Label>
              <Select
                value={formData.security_level}
                onValueChange={(value: SecurityLevel) =>
                  setFormData((prev: CreateLabTestRequestInput) => ({ ...prev, security_level: value }))
                }
              >
                <SelectTrigger className="h-12">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">
                    <div className="flex items-center space-x-2">
                      <span>🟡</span>
                      <span>Low Security</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="medium">
                    <div className="flex items-center space-x-2">
                      <span>🟠</span>
                      <span>Medium Security</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="high">
                    <div className="flex items-center space-x-2">
                      <span>🔴</span>
                      <span>High Security</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="strict">
                    <div className="flex items-center space-x-2">
                      <span>🟣</span>
                      <span>Strict Security</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
              
              <div className="p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-2 mb-2">
                  <span className="text-lg">{getSecurityLevelInfo(formData.security_level).emoji}</span>
                  <span className="font-medium">{formData.security_level.toUpperCase()} SECURITY</span>
                </div>
                <p className="text-sm text-gray-600">
                  {getSecurityLevelInfo(formData.security_level).desc}
                </p>
              </div>
            </div>

            <Button 
              type="submit" 
              disabled={isLoading} 
              className="w-full h-12 text-lg bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700"
            >
              {isLoading ? '🔬 Testing...' : '🚀 Run Lab Test'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Results Section */}
      {labTestRequests.length === 0 ? (
        <Card className="shadow-lg border-0">
          <CardContent className="p-8 text-center">
            <div className="text-6xl mb-4">🧪</div>
            <p className="text-gray-500 text-lg">No lab tests yet. Run your first test above!</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-gray-800">🔬 Lab Test Results</h2>
          {labTestRequests.map((request: LabTestResponse) => (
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
                    <div className="flex items-center space-x-1">
                      <span>{getSecurityLevelInfo(request.security_level).emoji}</span>
                      <Badge variant="secondary" className="capitalize">
                        {request.security_level} Security
                      </Badge>
                    </div>
                  </div>
                  <span className="text-sm text-gray-500">
                    {request.created_at.toLocaleDateString()} {request.created_at.toLocaleTimeString()}
                  </span>
                </div>
                <p className="font-mono text-sm text-purple-600 break-all">{request.url}</p>
                {request.page_title && (
                  <p className="text-lg font-medium text-gray-800">📄 {request.page_title}</p>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {request.error_message && (
                  <Alert variant="destructive">
                    <AlertDescription>{request.error_message}</AlertDescription>
                  </Alert>
                )}

                <Separator />

                {/* Content Tabs */}
                <Tabs defaultValue="filtered" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="filtered">🛡️ Filtered Content</TabsTrigger>
                    <TabsTrigger value="original">📝 Original Content</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="filtered" className="space-y-3">
                    {request.filtered_content && (
                      <div>
                        <div className="flex items-center space-x-2 mb-2">
                          <Label className="text-xs font-medium text-gray-500">
                            SECURITY FILTERED CONTENT ({request.security_level.toUpperCase()})
                          </Label>
                          <span>{getSecurityLevelInfo(request.security_level).emoji}</span>
                        </div>
                        <ScrollArea className="h-64 p-4 bg-gradient-to-br from-purple-50 to-pink-50 rounded-lg border">
                          <pre className="text-xs font-mono text-gray-700 whitespace-pre-wrap break-all">
                            {request.filtered_content}
                          </pre>
                        </ScrollArea>
                      </div>
                    )}
                  </TabsContent>
                  
                  <TabsContent value="original" className="space-y-3">
                    {request.content && (
                      <div>
                        <Label className="text-xs font-medium text-gray-500">ORIGINAL CONTENT</Label>
                        <ScrollArea className="h-64 mt-2 p-4 bg-gray-50 rounded-lg border">
                          <pre className="text-xs font-mono text-gray-700 whitespace-pre-wrap break-all">
                            {request.content}
                          </pre>
                        </ScrollArea>
                      </div>
                    )}
                  </TabsContent>
                </Tabs>

                {request.response_headers && Object.keys(request.response_headers).length > 0 && (
                  <div>
                    <Label className="text-xs font-medium text-gray-500">RESPONSE HEADERS</Label>
                    <ScrollArea className="h-32 mt-2 p-3 bg-gray-50 rounded-lg border">
                      <div className="space-y-1">
                        {Object.entries(request.response_headers).map(([key, value]: [string, string]) => (
                          <div key={key} className="font-mono text-xs">
                            <span className="text-purple-600">{key}:</span> <span className="text-gray-700">{value}</span>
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