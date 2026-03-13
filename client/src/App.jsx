import React, { useState, useCallback } from 'react';
import './App.css';

function App() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [productData, setProductData] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [proImage, setProImage] = useState(null);
  const [proConcept, setProConcept] = useState(null);
  const [pricingData, setPricingData] = useState(null);
  const [isComparingPrice, setIsComparingPrice] = useState(false);

  const onDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      setSelectedFile(file);
    }
  }, []);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setIsAnalyzing(true);
    
    const formData = new FormData();
    formData.append('image', selectedFile);

    try {
      const response = await fetch('http://localhost:5000/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      if (data.error) {
        alert('Server Error: ' + data.error);
        setIsAnalyzing(false);
        return;
      }
      setProductData(data);
    } catch (error) {
      console.error('Upload failed:', error);
      alert('Error connecting to server. Make sure your backend is running.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const generateProImage = async () => {
    if (!productData) return;
    setIsGenerating(true);
    try {
      const response = await fetch('http://localhost:5000/api/generate-lifestyle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productName: productData.title }),
      });
      const data = await response.json();
      if (data.error) {
        alert('Generation Error: ' + data.error);
        setIsGenerating(false);
        return;
      }
      setProImage(data.imageUrl);
      if (data.isConcept) {
        setProConcept({ concept: data.concept, masterPrompt: data.master_prompt });
      } else {
        setProConcept(null);
      }
    } catch (error) {
      console.error('Generation failed:', error);
      alert('Failed to generate pro image.');
    } finally {
      setIsGenerating(false);
    }
  };

  const consultPricing = async () => {
    if (!productData) return;
    setIsComparingPrice(true);
    try {
      const response = await fetch('http://localhost:5000/api/consult-pricing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productName: productData.title }),
      });
      const data = await response.json();
      setPricingData(data);
    } catch (error) {
      console.error('Pricing lookup failed:', error);
      alert('Failed to fetch market prices.');
    } finally {
      setIsComparingPrice(false);
    }
  };


  const updateField = (field, value) => {
    setProductData(prev => ({ ...prev, [field]: value }));
  };

  const updateDimension = (dim, value) => {
    setProductData(prev => ({
      ...prev,
      dimensions: { ...prev.dimensions, [dim]: value }
    }));
  };

  return (
    <div className="app-container">
      <header className="hero-section">
        <h1 className="hero-title">LaunchKart Studio</h1>
        <p className="hero-subtitle">
          The ultimate one-stop studio for your next product launch.
        </p>
      </header>

      {isAnalyzing && (
        <div className="loading-overlay">
          <div className="loading-spinner"></div>
          <p className="loading-text">AI is analyzing your product...</p>
        </div>
      )}

      {isGenerating && (
        <div className="loading-overlay">
          <div className="loading-spinner"></div>
          <p className="loading-text">Processing your request...</p>
        </div>
      )}

      {isComparingPrice && (
        <div className="loading-overlay">
          <div className="loading-spinner"></div>
          <p className="loading-text">Scraping marketplaces for similar products...</p>
        </div>
      )}

      {!productData ? (
        <div className="upload-section">
          <div 
            className={`drop-zone ${isDragging ? 'active' : ''}`}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            onClick={() => document.getElementById('file-input').click()}
          >
            <input 
              type="file" 
              id="file-input" 
              hidden 
              accept="image/*" 
              onChange={handleFileChange} 
            />
            {selectedFile ? (
              <img 
                src={URL.createObjectURL(selectedFile)} 
                alt="Preview" 
                className="preview-thumbnail" 
              />
            ) : (
              <div className="drop-zone-text">
                <svg width="40" height="40" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ marginBottom: '1rem', opacity: 0.5 }}>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"></path>
                </svg>
                <p>Drag and drop product photo</p>
                <p style={{ fontSize: '0.8rem', opacity: 0.6 }}>or click to browse</p>
              </div>
            )}
          </div>
          {selectedFile && (
            <button className="upload-button" onClick={handleUpload}>
              Launch AI Analysis
            </button>
          )}
        </div>
      ) : (
        <div className="product-preview" style={{ animation: 'fadeIn 0.8s ease' }}>
          <h2 style={{ marginBottom: '2rem', color: 'var(--accent-secondary)' }}>Product Preview & Editor</h2>
          <div className="dashboard-grid">
            <div className="editable-card" style={{ gridColumn: 'span 2' }}>
              <label className="card-label">Product Title (SEO Optimized)</label>
              <input 
                className="card-input" 
                value={productData.title} 
                onChange={(e) => updateField('title', e.target.value)}
              />
            </div>
            
            <div className="editable-card" style={{ gridColumn: 'span 2' }}>
              <label className="card-label">Amazon India Category</label>
              <input 
                className="card-input" 
                value={productData.amazon_category} 
                onChange={(e) => updateField('amazon_category', e.target.value)}
              />
            </div>

            <div className="editable-card" style={{ gridColumn: 'span 2' }}>
              <label className="card-label">Flipkart Category</label>
              <input 
                className="card-input" 
                value={productData.flipkart_category} 
                onChange={(e) => updateField('flipkart_category', e.target.value)}
              />
            </div>

            <div className="editable-card" style={{ gridColumn: 'span 2' }}>
              <label className="card-label">Regulatory Compliance (BIS / FSSAI / BEE)</label>
              <input 
                className="card-input" 
                value={productData.compliance} 
                onChange={(e) => updateField('compliance', e.target.value)}
                style={{ color: 'var(--accent-secondary)', fontWeight: 'bold' }}
              />
            </div>

            <div className="editable-card" style={{ gridColumn: 'span 2' }}>
              <label className="card-label">Description</label>
              <textarea 
                className="card-textarea" 
                value={productData.description} 
                onChange={(e) => updateField('description', e.target.value)}
              />
            </div>

            <div className="editable-card">
              <label className="card-label">Weight (grams)</label>
              <input 
                className="card-input" 
                value={productData.estimated_weight_grams} 
                onChange={(e) => updateField('estimated_weight_grams', e.target.value)}
              />
            </div>

            <div className="editable-card">
              <label className="card-label">Length (mm)</label>
              <input 
                className="card-input" 
                value={productData.dimensions?.length} 
                onChange={(e) => updateDimension('length', e.target.value)}
              />
            </div>

            <div className="editable-card">
              <label className="card-label">Width (mm)</label>
              <input 
                className="card-input" 
                value={productData.dimensions?.width} 
                onChange={(e) => updateDimension('width', e.target.value)}
              />
            </div>

            {(productData || pricingData) && (
              <div className="editable-card" style={{ gridColumn: 'span 2', borderColor: 'var(--accent-secondary)' }}>
                <label className="card-label" style={{ color: 'var(--accent-secondary)' }}>Market Intelligence (AI Web-Scraped)</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
                  <div>
                    <span style={{ fontSize: '0.8rem', opacity: 0.7 }}>Avg. Market Price</span>
                    <p style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{productData.market_intelligence?.average_market_price}</p>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.8rem', opacity: 0.7 }}>Lowest Spotted</span>
                    <p style={{ fontSize: '1.2rem', fontWeight: 'bold', color: '#ff4d4d' }}>{productData.market_intelligence?.lowest_price}</p>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.8rem', opacity: 0.7 }}>Launch Tip</span>
                    <p style={{ fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--accent-secondary)' }}>{productData.market_intelligence?.suggested_launch_price}</p>
                  </div>
                </div>
                <div style={{ marginTop: '1.5rem', overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #333', textAlign: 'left', opacity: 0.6 }}>
                        <th style={{ padding: '8px 0' }}>Marketplace</th>
                        <th style={{ padding: '8px 0' }}>Price</th>
                        <th style={{ padding: '8px 0' }}>Link</th>
                      </tr>
                    </thead>
                    <tbody>
                      {productData.market_intelligence?.platform_comparison?.map((p, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid #222' }}>
                          <td style={{ padding: '10px 0', fontWeight: 'bold' }}>{p.platform}</td>
                          <td style={{ padding: '10px 0', color: 'var(--accent-secondary)' }}>{p.price}</td>
                          <td style={{ padding: '10px 0' }}>
                            <a href={p.link} target="_blank" rel="noreferrer" style={{ color: '#4a90e2', textDecoration: 'none' }}>View listing</a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div style={{ marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid #333' }}>
                  <span style={{ fontSize: '0.8rem', opacity: 0.7 }}>Notable Competitors:</span>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '5px' }}>
                    {productData.market_intelligence?.competitors?.map((c, i) => (
                      <span key={i} style={{ fontSize: '0.75rem', background: '#333', padding: '3px 8px', borderRadius: '4px' }}>{c}</span>
                    ))}
                  </div>
                </div>
                {productData.market_intelligence?.market_insight && (
                  <div style={{ marginTop: '1rem', padding: '10px', background: 'rgba(255,153,0,0.1)', borderRadius: '8px', borderLeft: '3px solid #FF9900' }}>
                    <span style={{ fontSize: '0.7rem', color: '#FF9900', fontWeight: 'bold', textTransform: 'uppercase' }}>AI Market Insight</span>
                    <p style={{ fontSize: '0.85rem', marginTop: '4px', lineHeight: '1.4' }}>{productData.market_intelligence?.market_insight}</p>
                  </div>
                )}
              </div>
            )}

            <div className="editable-card">
              <label className="card-label">Height (mm)</label>
              <input 
                className="card-input" 
                value={productData.dimensions?.height} 
                onChange={(e) => updateDimension('height', e.target.value)}
              />
            </div>
          </div>

          <div className="action-bar">
            <button className="upload-button" onClick={generateProImage}>
              <svg width="20" height="20" fill="currentColor" viewBox="0 0 20 20" style={{ marginRight: '8px' }}>
                <path d="M4 3a2 2 0 100 4h12a2 2 0 100-4H4z" />
                <path fillRule="evenodd" d="M3 8h14v7a2 2 0 01-2 2H5a2 2 0 01-2-2V8zm5 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z" clipRule="evenodd" />
              </svg>
              Generate Assets
            </button>
            <button 
              className="upload-button" 
              style={{ background: 'var(--accent-secondary)', color: 'black' }}
              onClick={() => {
                const { length, width, height } = productData.dimensions || {};
                if (length && width && height) {
                  const url = `https://www.templatemaker.nl/en/cardbox/?L=${length}&W=${width}&H=${height}&U=mm`;
                  window.open(url, '_blank');
                } else {
                  alert('Please ensure dimensions are filled to generate a template.');
                }
              }}
            >
              <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24" style={{ marginRight: '8px' }}>
                <path d="M21 16.5C21 16.88 20.79 17.21 20.47 17.38L12.57 21.82C12.41 21.94 12.21 22 12 22C11.79 22 11.59 21.94 11.43 21.82L3.53 17.38C3.21 17.21 3 16.88 3 16.5V7.5C3 7.12 3.21 6.79 3.53 6.62L11.43 2.18C11.59 2.06 11.79 2 12 2C12.21 2 12.41 2.06 12.57 2.18L20.47 6.62C20.79 6.79 21 7.12 21 7.5V16.5Z" />
              </svg>
              Design Packaging
            </button>
            <button 
              className="upload-button" 
              style={{ background: 'transparent', border: '1px solid #333' }}
              onClick={() => { setProductData(null); setSelectedFile(null); setProImage(null); setProConcept(null); }}
            >
              Upload New Product
            </button>
          </div>

          {proImage && (
            <div className="pro-image-preview" style={{ animation: 'fadeIn 1s ease' }}>
              <div style={{ display: 'grid', gridTemplateColumns: proConcept ? '1fr 1fr' : '1fr', gap: '2rem' }}>
                <div>
                  <img src={proImage} alt="Pro Lifestyle" className="lifestyle-image" style={{ width: '100%', borderRadius: '12px' }} />
                  {proConcept && (
                     <p style={{ fontSize: '0.8rem', opacity: 0.6, marginTop: '8px', textAlign: 'center' }}>
                       (Concept preview - High-Res quota reached)
                     </p>
                  )}
                </div>
                {proConcept && (
                  <div className="editable-card" style={{ borderColor: 'var(--accent-primary)', textAlign: 'left' }}>
                    <label className="card-label" style={{ color: 'var(--accent-primary)' }}>Studio Staging Concept</label>
                    <p style={{ fontSize: '0.9rem', lineHeight: '1.6', marginBottom: '1.5rem' }}>{proConcept.concept}</p>
                    
                    <label className="card-label" style={{ color: 'var(--accent-primary)' }}>Master Prompt (Midjourney/DALL-E)</label>
                    <div style={{ background: '#1a1a1a', padding: '12px', borderRadius: '8px', border: '1px solid #333' }}>
                      <code style={{ fontSize: '0.8rem', color: '#ccc' }}>{proConcept.masterPrompt}</code>
                    </div>
                    <button 
                      className="upload-button" 
                      style={{ marginTop: '1rem', fontSize: '0.8rem', padding: '10px' }}
                      onClick={() => {
                        navigator.clipboard.writeText(proConcept.masterPrompt);
                        alert('Prompt copied for Midjourney!');
                      }}
                    >
                      Copy Master Prompt
                    </button>
                  </div>
                )}
              </div>
              <div style={{ marginTop: '1.5rem' }}>
                <a href={proImage} download="pro-lifestyle.png" className="upload-button" style={{ fontSize: '0.9rem', padding: '0.75rem 2rem' }}>
                  Download Studio Layout
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      <footer style={{ marginTop: 'auto', padding: '5rem 0', opacity: 0.4, fontSize: '0.9rem' }}>
        &copy; 2026 LaunchKart Studio. Powered by Gemini 1.5 Flash.
      </footer>
    </div>
  );
}

export default App;
