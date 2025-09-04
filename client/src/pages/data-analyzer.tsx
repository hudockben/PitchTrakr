import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Header from '@/components/layout/header';
import Sidebar from '@/components/layout/sidebar';

interface AnalysisResult {
  sheetName: string;
  totalRows: number;
  columns: string[];
  pitcherCounts: Record<string, number>;
  warrenData: any[];
  warrenVariations: Array<[string, number]>;
}

export default function DataAnalyzer() {
  const [results, setResults] = useState<AnalysisResult[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string>('');

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setError('');
    setResults([]);

    try {
      // Import the XLSX library dynamically
      const XLSX = await import('xlsx');
      
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });

      const analysisResults: AnalysisResult[] = [];

      workbook.SheetNames.forEach(sheetName => {
        const sheet = workbook.Sheets[sheetName];
        const data = XLSX.utils.sheet_to_json(sheet);

        if (data.length === 0) return;

        const columns = Object.keys(data[0] as any);
        
        // Find pitcher column
        const pitcherColumn = columns.find(col => 
          col.toLowerCase().includes('pitcher') || 
          col.toLowerCase().includes('pitcher_name')
        );

        // Count pitcher occurrences
        const pitcherCounts: Record<string, number> = {};
        if (pitcherColumn) {
          data.forEach((row: any) => {
            const pitcher = row[pitcherColumn];
            if (pitcher) {
              pitcherCounts[pitcher] = (pitcherCounts[pitcher] || 0) + 1;
            }
          });
        }

        // Find Warren data
        const warrenData = data.filter((row: any) => 
          Object.values(row).some(val => 
            val && val.toString().toLowerCase().includes('warren')
          )
        );

        // Find Warren variations
        const warrenVariations = Object.entries(pitcherCounts)
          .filter(([name]) => 
            name.toLowerCase().includes('war') || 
            name.toLowerCase().includes('warren')
          )
          .sort(([,a], [,b]) => (b as number) - (a as number));

        analysisResults.push({
          sheetName,
          totalRows: data.length,
          columns,
          pitcherCounts,
          warrenData,
          warrenVariations
        });
      });

      setResults(analysisResults);
    } catch (err) {
      setError('Error processing file: ' + (err as Error).message);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6">
          <div className="max-w-6xl mx-auto">
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">Production Data Analyzer</h1>
              <p className="text-gray-600">Upload your production database export to analyze Warren's pitcher data</p>
            </div>

            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Upload Database Export</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="file-upload"
                  />
                  <label htmlFor="file-upload" className="cursor-pointer">
                    <div className="text-gray-500">
                      <i className="fas fa-upload text-4xl mb-4"></i>
                      <p className="text-lg">Click to upload your Excel file</p>
                      <p className="text-sm">(.xlsx, .xls, .csv files supported)</p>
                    </div>
                  </label>
                </div>
                
                {isProcessing && (
                  <div className="mt-4 text-center">
                    <i className="fas fa-spinner animate-spin text-2xl text-blue-600"></i>
                    <p className="text-gray-600 mt-2">Processing file...</p>
                  </div>
                )}

                {error && (
                  <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded">
                    <p className="text-red-700">{error}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {results.map((result, index) => (
              <Card key={index} className="mb-6">
                <CardHeader>
                  <CardTitle>{result.sheetName} Analysis</CardTitle>
                  <p className="text-gray-600">Total rows: {result.totalRows}</p>
                  <p className="text-sm text-gray-500">Columns: {result.columns.join(', ')}</p>
                </CardHeader>
                <CardContent>
                  {result.warrenVariations.length > 0 ? (
                    <>
                      <div className="mb-6">
                        <h3 className="text-lg font-semibold mb-3 text-green-700">
                          🎯 Warren Data Found!
                        </h3>
                        <div className="bg-yellow-50 border border-yellow-200 rounded p-4">
                          <h4 className="font-medium mb-2">Warren Name Variations:</h4>
                          {result.warrenVariations.map(([name, count]) => (
                            <div key={name} className="flex justify-between items-center py-1">
                              <span className="font-mono text-sm">{name}</span>
                              <span className="bg-yellow-200 px-2 py-1 rounded text-sm font-bold">
                                {count} entries
                              </span>
                            </div>
                          ))}
                        </div>
                        
                        <div className="mt-4">
                          <p className="text-sm text-gray-600">
                            <strong>Analysis:</strong> {
                              result.warrenVariations.length > 1 
                                ? `Found ${result.warrenVariations.length} different name variations for Warren! This explains the data inconsistency.`
                                : `Warren appears consistently as "${result.warrenVariations[0][0]}" with ${result.warrenVariations[0][1]} entries.`
                            }
                          </p>
                        </div>
                      </div>

                      {result.warrenData.length > 0 && (
                        <div className="mb-6">
                          <h4 className="font-medium mb-2">Sample Warren Data (first 10 rows):</h4>
                          <div className="overflow-x-auto">
                            <table className="min-w-full border border-gray-200">
                              <thead className="bg-gray-50">
                                <tr>
                                  {result.columns.slice(0, 8).map(col => (
                                    <th key={col} className="px-3 py-2 text-left text-xs font-medium text-gray-500 border-b">
                                      {col}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {result.warrenData.slice(0, 10).map((row: any, idx) => (
                                  <tr key={idx} className="hover:bg-gray-50">
                                    {result.columns.slice(0, 8).map(col => (
                                      <td key={col} className="px-3 py-2 text-sm border-b">
                                        {row[col] || ''}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <i className="fas fa-search text-3xl mb-2"></i>
                      <p>No Warren data found in this sheet</p>
                    </div>
                  )}

                  {Object.keys(result.pitcherCounts).length > 0 && (
                    <div>
                      <h4 className="font-medium mb-2">All Pitcher Names:</h4>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 max-h-64 overflow-y-auto">
                        {Object.entries(result.pitcherCounts)
                          .sort(([,a], [,b]) => (b as number) - (a as number))
                          .map(([name, count]) => (
                            <div 
                              key={name} 
                              className={`p-2 rounded text-sm ${
                                name.toLowerCase().includes('warren') 
                                  ? 'bg-yellow-100 border border-yellow-300' 
                                  : 'bg-gray-100'
                              }`}
                            >
                              <div className="font-medium">{name}</div>
                              <div className="text-xs text-gray-600">{count} entries</div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}