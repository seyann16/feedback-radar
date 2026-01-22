<?php

namespace App\Services;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Cache;

/**
 * Service for extracting themes from feedback using AI and grouping algorithms
 * 
 * Key Design Decisions:
 *      1. Hybrid approach: AI embeddings + statistical keyword extraction
 *      2. Batch processing for efficiency (Hugging Face supports batch)
 *      3. Caching embeddings to reduce AI API calls
 *      4. Fallback to TF-IDF if AI service fails
 */
class ThemeExtractionService
{
    private AiService $aiService;
    private array $stopWords;

    public function __construct(AiService $aiService)
    {
        $this->aiService = $aiService;

        // Basic stop words for english - expand as needed
        $this->stopWords = 
        [
            'the', 'a', 'an', 'and', 'or', 'but', 'if', 'because', 'as', 'what',
            'when', 'where', 'how', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
            'by', 'from', 'up', 'down', 'into', 'over', 'after', 'is', 'am', 'are',
            'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does',
            'did', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her',
            'us', 'them', 'my', 'your', 'his', 'its', 'their', 'this', 'that'
        ];
    }

    /**
     * Main method
     */
    public function extractThemes(Collection $feedbackItems, int $maxThemes = 8): array
    {
        if ($feedbackItems->isEmpty()) {
            return [];
        }

        // Step 1: Preprocess Text
        $texts = $feedbackItems->pluck('text')->toArray();
        $preprocessedTexts = $this->preprocessBatch($texts);

        // Step 2: Get embeddings (with caching and fallback)
        $embeddings = $this->getEmbeddings($preprocessedTexts);

        // Step 3: Cluster similar feedback
        $clusters = $this->clusterEmbeddings($embeddings, $maxThemes);

        // Step 4: Extract keywords for each cluster
        $themes = $this->extractThemeKeywords($clusters, $preprocessedTexts);

        // Step 5: Enrich with sentiment analysis
        return $this->enrichThemesWithSentiment($themes, $feedbackItems);
    }
    
    /**
     * Clean and normalize text for better embeddings.
     */
    private function preprocessBatch(array $texts): array
    {
        return array_map(function ($text) {
            // Convert to lowercase
            $text = strtolower($text);
            
            // Remove special characters but keep basic punctuation for context
            $text = preg_replace('/[^\w\s.!?,]/u', ' ', $text);

            // Remove extra whitespace
            $text = preg_replace('/\s+/', ' ', $text);

            // Tokenize and remove stop words (simple version)
            $words = explode(' ', $text);
            $words = array_filter($words, function ($word) {
                return !in_array($word, $this->stopWords) && strlen($word) > 2;
            });

            return implode(' ', $words);
        }, $texts);
    }

    /**
     * Get embeddings from AI service or fallback to tf-idf
     */
    private function getEmbeddings(array $texts): array
    {
        $cacheKey = 'embeddings_' . md5(serialize($texts));

        // Try cache first
        if (Cache::has($cacheKey)) {
            return Cache::get($cacheKey);
        }

        try {
            // Use the embedding model instead of sentiment
            $embeddings = $this->aiService->getEmbeddings($texts);

            // Cache for 24 hours
            Cache::put($cacheKey, $embeddings, now()->addHours(24));

            return $embeddings;
        } catch (\Exception $e) {
            Log::warning('AI embedding service failed, falling back to TF-IDF', [
                'error' => $e->getMessage(),
                'text_count' => count($texts),
            ]);

            // Fallback: Use simple TF-IDF vectors
            return $this->fallbackToTfIdf($texts);
        }
    }

    /**
     * Simple K-means clustering implementation  
     */
    private function clusterEmbeddings(array $embeddings, int $k): array
    {
        // 1. Safety Checks
        if (empty($embeddings)) return [];
        if ($k <= 0) return [];
        if ($k >= count($embeddings)) {
            // More clusters than items? Just return each item as its own cluster.
            $result = [];
            foreach (array_keys($embeddings) as $index) {
                $result[] = [$index];
            }
            return $result;
        }

        // 2. Initialize Centroids: Pick k random points as starting centers
        // We use array_rand to get random keys from the input array
        $randomKeys = array_rand($embeddings, $k);
        // Ensure $randomKeys is an array (array_rand returns int if k=1)
        if (!is_array($randomKeys)) {
            $randomKeys = [$randomKeys];
        }
        
        $centroids = [];
        foreach ($randomKeys as $key) {
            $centroids[] = $embeddings[$key];
        }

        $assignments = [];
        $dimensionality = count($embeddings[0]); // e.g., 384 dimensions
        $maxIterations = 10; // Cap loops for speed (usually converges in 5-8)

        // 3. The Loop
        for ($iter = 0; $iter < $maxIterations; $iter++) {
            $clusters = array_fill(0, $k, []); // Reset buckets: [0 => [], 1 => [], ...]
            $newAssignments = [];

            // A. Assignment Step: Assign each point to the closest centroid
            foreach ($embeddings as $index => $vector) {
                $bestCluster = 0;
                $minDistSq = PHP_FLOAT_MAX;

                // Check distance to every centroid
                foreach ($centroids as $cIndex => $centroid) {
                    // Manual distance calculation (Squared Euclidean) is faster than array_sum/map
                    $distSq = 0.0;
                    for ($d = 0; $d < $dimensionality; $d++) {
                        // Optimization: Do the math inline
                        $diff = $vector[$d] - $centroid[$d];
                        $distSq += $diff * $diff;
                    }

                    if ($distSq < $minDistSq) {
                        $minDistSq = $distSq;
                        $bestCluster = $cIndex;
                    }
                }

                $clusters[$bestCluster][] = $index;
                $newAssignments[$index] = $bestCluster;
            }

            // B. Convergence Check: If nothing moved, stop early
            if ($newAssignments === $assignments) {
                break;
            }
            $assignments = $newAssignments;

            // C. Update Step: Move centroids to the average of their cluster
            foreach ($clusters as $cIndex => $indices) {
                $count = count($indices);
                if ($count === 0) continue; // Skip empty clusters

                // Initialize a zero vector
                $newCentroid = array_fill(0, $dimensionality, 0.0);

                // Sum up all vectors in this cluster
                foreach ($indices as $idx) {
                    $vec = $embeddings[$idx];
                    for ($d = 0; $d < $dimensionality; $d++) {
                        $newCentroid[$d] += $vec[$d];
                    }
                }

                // Divide by count to get average
                for ($d = 0; $d < $dimensionality; $d++) {
                    $centroids[$cIndex][$d] = $newCentroid[$d] / $count;
                }
            }
        }

        // Returns: [ 0 => [text_id_1, text_id_5], 1 => [text_id_2] ... ]
        return $clusters;
    }

    
    /**
     * Extract keywords for each cluster using frequency analysis
     */
    private function extractThemeKeywords(array $clusters, array $texts): array
    {
        $themes = [];

        foreach ($clusters as $clusterId => $itemIndices) {
            if (empty($itemIndices)) {
                continue;
            }

            // Combine all text in this cluster
            $clusterTexts = [];
            foreach ($itemIndices as $index) {
                $clusterTexts[] = $texts[$index];
            }

            $combinedText = implode(' ', $clusterTexts);

            // Simple keyword extraction based on frequency
            $words = str_word_count($combinedText, 1);
            $wordFreq = array_count_values($words);
            arsort($wordFreq);

            // Get top 5 keywords (excluding very common words)
            $keywords = array_slice(array_keys($wordFreq), 0, 5);

            // Generate a theme name from top keywords
            $themeName = $this->generateThemeName($keywords, $clusterTexts);

            $themes[] = [
                'id' => $clusterId,
                'name' => $themeName,
                'keywords' => $keywords,
                'item_count' => count($itemIndices),
                'item_indices' => $itemIndices,
            ];           
        }

        return $themes;
    }

    /**
     * Enrich themes with sentiment distribution.
     */
    private function enrichThemesWithSentiment(array $themes, Collection $feedbackItems): array
    {
        foreach ($themes as &$theme) {
            $sentimentCounts = ['positive' => 0, 'neutral' => 0, 'negative' => 0];

            foreach ($theme['item_indices'] as $index) 
            {
                $item = $feedbackItems[$index];
                // Convert enum to string value if it's an enum
                $sentiment = $item->sentiment;
                if ($sentiment instanceof \App\Enums\FeedbackSentiment) {
                    $sentiment = $sentiment->value;
                } elseif ($sentiment === null) {
                    $sentiment = 'neutral';
                }
                $sentimentCounts[$sentiment]++;
            }

            $theme['sentiment_distribution'] = $sentimentCounts;

            // Determine dominant sentiment
            arsort($sentimentCounts);
            $theme['dominant_sentiment'] = array_key_first($sentimentCounts);

            // Calculate percentages
            $total = array_sum($sentimentCounts);
            foreach ($sentimentCounts as $key => $count) {
                $theme['sentiment_percentages'][$key] = $total > 0 ? round(($count / $total) * 100) : 0;
            }
        }

        return $themes;
    }

    /**
     * Fallback method using TF-IDF when AI service is unavailable.
     */
    private function fallbackToTfIdf(array $texts): array
    {
        // Phase 1: The Scanner
        $vocabulary = [];
        $docFrequencies = [];
        $totalDocs = count($texts);
        $currentIndex = 0;

        foreach ($texts as $text) {
            $words = array_filter(explode(' ', $text));
            $uniqueWords = array_unique($words);

            foreach ($uniqueWords as $word) {
                // 1. Build Global Dictionary
                if (!isset($vocabulary[$word])) {
                    $vocabulary[$word] = $currentIndex;
                    $currentIndex++;
                }

                // 2. Count Document Frequency
                if (!isset($docFrequencies[$word])) {
                    $docFrequencies[$word] = 0;
                }
                $docFrequencies[$word]++;
            }
        }

        // Phase 2: The Calculator
        $idfScores = [];
        foreach ($docFrequencies as $word => $count) {
            // Formula: log( Total / (Count + 1) )
            $idfScores[$word] = log($totalDocs / ($count + 1));
        }

        // Phase 3: The Vectorizer (TF * IDF * Normalization)
        $finalVectors = [];
        $vocabSize = count($vocabulary);

        foreach ($texts as $text) {
            $words = array_filter(explode(' ', $text));
            $wordCountInDoc = count($words);

            // Initialize vector with zeros
            $vector = array_fill(0, $vocabSize, 0.0);

            if ($wordCountInDoc === 0) {
                $finalVectors[] = $vector;
                continue;
            }

            // Count frequency of each word in this document
            $termCounts = array_count_values($words);
            $sumSquares = 0.0; // Used for L2 Normalization

            foreach ($termCounts as $word => $count) {
                if (isset($vocabulary[$word])) {
                    // 1. Calculate TF
                    $tf = $count / $wordCountInDoc;

                    // 2. Get IDF
                    $idf = $idfScores[$word];

                    // 3. Compute TF-IDF
                    $index = $vocabulary[$word];
                    $score = $tf * $idf;

                    $vector[$index] = $score;

                    // Accumulate squares for normalization
                    $sumSquares += ($score * $score);
                }
            }

            // 4. L2 Normalization
            $magnitude = sqrt($sumSquares);

            // Divide every item by magnitude to shrink it to unit length
            if ($magnitude > 0) {
                foreach ($vector as $i => $val) {
                    $vector[$i] = $val / $magnitude;
                }
            }

            $finalVectors[] = $vector;
        }
        return $finalVectors;
    }

    /**
     * Generate a readable theme name for keywords.
     */
    private function generateThemeName(array $keywords, array $sampleTexts): string
    {
        if (empty($keywords)) {
            return 'General Feedback';
        }

        // Try to create a natural sounding name
        $topKeyword = $keywords[0];

        // Capitalize and make plural if needed
        $name = ucfirst($topKeyword);

        // Check if it's already plural
        if (!str_ends_with($name, 's')) {
            $name .= 's';
        }

        // Add context if we have a second keyword
        if (count($keywords) > 1) {
            $name .= ' and ' . ucfirst($keywords[1]);
        }

        return $name;
    }
}
