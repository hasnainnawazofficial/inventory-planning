import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink, FileCode2, FileText } from 'lucide-react';
import appPyRaw from '../../streamlit_app/app.py?raw';
import requirementsTxtRaw from '../../streamlit_app/requirements.txt?raw';
import readmeMdRaw from '../../streamlit_app/README.md?raw';
import { generateSampleFmcgData, recordsToCsv } from '../lib/forecasting';

type FileTab = 'app.py' | 'requirements.txt' | 'README.md';

export const StreamlitDeployView: React.FC = () => {
  const [activeFile, setActiveFile] = useState<FileTab>('app.py');
  const [copiedFile, setCopiedFile] = useState<string | null>(null);

  const fileContents: Record<FileTab, string> = {
    'app.py': appPyRaw,
    'requirements.txt': requirementsTxtRaw,
    'README.md': readmeMdRaw,
  };

  const triggerDownload = (filename: string, content: string, mime = 'text/plain') => {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopy = async (filename: FileTab) => {
    try {
      await navigator.clipboard.writeText(fileContents[filename]);
      setCopiedFile(filename);
      setTimeout(() => setCopiedFile(null), 2000);
    } catch {
      // Clipboard fallback ignored if browser blocks
    }
  };

  const handleDownloadSampleCsv = () => {
    const csv = recordsToCsv(generateSampleFmcgData());
    triggerDownload('sample_fmcg_data.csv', csv, 'text/csv');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Streamlit Cloud Deployment Package
            </h2>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Download these lightweight Python files and deploy directly on Streamlit Community Cloud using scikit-learn, pandas, and Plotly with zero heavy dependencies.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => triggerDownload('app.py', appPyRaw)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download app.py
            </button>
            <button
              type="button"
              onClick={() => triggerDownload('requirements.txt', requirementsTxtRaw)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download requirements.txt
            </button>
            <button
              type="button"
              onClick={handleDownloadSampleCsv}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Sample FMCG CSV
            </button>
          </div>
        </div>

        {/* 4-step deployment instructions */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pt-5">
          <div>
            <div className="text-xs font-mono text-teal-700 font-medium mb-1">01. Create GitHub Repo</div>
            <p className="text-sm font-medium text-slate-900">Upload app.py &amp; requirements.txt</p>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Push both files to the root of a public or private GitHub repository.
            </p>
          </div>
          <div>
            <div className="text-xs font-mono text-teal-700 font-medium mb-1">02. Open Streamlit Cloud</div>
            <p className="text-sm font-medium text-slate-900">Sign in at share.streamlit.io</p>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Connect your GitHub account and select <span className="font-medium">Create app</span>.
            </p>
          </div>
          <div>
            <div className="text-xs font-mono text-teal-700 font-medium mb-1">03. Select Entry File</div>
            <p className="text-sm font-medium text-slate-900">Set Main file path to app.py</p>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Streamlit Cloud automatically installs the 5 packages in <span className="font-mono">requirements.txt</span>.
            </p>
          </div>
          <div>
            <div className="text-xs font-mono text-teal-700 font-medium mb-1">04. Deploy &amp; Plan</div>
            <p className="text-sm font-medium text-slate-900">Upload your FMCG CSV or test live</p>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Works out-of-the-box with built-in sample data or any custom FMCG CSV upload.
            </p>
          </div>
        </div>
      </div>

      {/* Code Inspector */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md">
            {(['app.py', 'requirements.txt', 'README.md'] as FileTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveFile(tab)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFile === tab
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'app.py' ? (
                  <FileCode2 className="w-3.5 h-3.5" />
                ) : (
                  <FileText className="w-3.5 h-3.5" />
                )}
                {tab}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleCopy(activeFile)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedFile === activeFile ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy {activeFile}
                </>
              )}
            </button>
            <a
              href="https://share.streamlit.io"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 hover:text-teal-900 hover:underline whitespace-nowrap shrink-0"
            >
              Open Streamlit Cloud
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <pre className="p-5 text-xs font-mono text-slate-800 bg-slate-50/50 overflow-x-auto max-h-[520px] leading-relaxed">
          <code>{fileContents[activeFile]}</code>
        </pre>
      </div>
    </div>
  );
};
