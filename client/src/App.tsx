import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { WebCrawlerPage } from '@/components/WebCrawlerPage';
import { LabTestPage } from '@/components/LabTestPage';

function App() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto p-6">
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">
            🕷️ Web Crawler & Lab Test Suite
          </h1>
          <p className="text-gray-600 text-lg">
            Advanced web content retrieval and security testing platform
          </p>
        </div>

        <Tabs defaultValue="crawler" className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="crawler" className="text-lg py-3">
              🌐 Web Crawler
            </TabsTrigger>
            <TabsTrigger value="labtest" className="text-lg py-3">
              🧪 Lab Test
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="crawler">
            <WebCrawlerPage />
          </TabsContent>
          
          <TabsContent value="labtest">
            <LabTestPage />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

export default App;