<?php

namespace App\Http\Controllers;

use App\Models\Workspace;
use App\Models\FeedbackItem;
use App\Models\Theme;
use App\Services\AnalyticsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class ExportController extends Controller
{
    public function feedbackCsv(Request $request, int $workspaceId)
    {
        $workspace = $this->authorizeWorkspace($workspaceId);

        $fileName = "feedback-workspace-{$workspace->id}.csv";

        return response()->streamDownload(function () use ($workspace) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['id', 'created_at', 'source', 'sentiment', 'sentiment_confidence', 'text']);

            FeedbackItem::query()
                ->where('workspace_id', $workspace->id)
                ->orderBy('id')
                ->chunk(500, function ($items) use ($out) {
                    foreach ($items as $item) {
                        fputcsv($out, [
                            $item->id,
                            optional($item->created_at)->toIso8601String(),
                            $item->source,
                            $item->sentiment?->value ?? $item->sentiment,
                            $item->sentiment_confidence,
                            $item->text,
                        ]);
                    }
                });

            fclose($out);
        }, $fileName, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function themesCsv(Request $request, int $workspaceId)
    {
        $workspace = $this->authorizeWorkspace($workspaceId);

        $fileName = "themes-workspace-{$workspace->id}.csv";

        return response()->streamDownload(function () use ($workspace) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['id', 'name', 'item_count', 'dominant_sentiment', 'keywords', 'last_processed_at']);

            Theme::query()
                ->where('workspace_id', $workspace->id)
                ->orderByDesc('item_count')
                ->chunk(200, function ($themes) use ($out) {
                    foreach ($themes as $theme) {
                        $keywords = is_array($theme->keywords) ? implode('|', $theme->keywords) : '';
                        fputcsv($out, [
                            $theme->id,
                            $theme->name,
                            $theme->item_count,
                            $theme->dominant_sentiment,
                            $keywords,
                            optional($theme->last_processed_at)->toIso8601String(),
                        ]);
                    }
                });

            fclose($out);
        }, $fileName, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function analyticsCsv(Request $request, int $workspaceId, AnalyticsService $analyticsService)
    {
        $workspace = $this->authorizeWorkspace($workspaceId);

        $days = (int) $request->query('days', 30);
        $days = max(1, min($days, 365));
        $interval = (string) $request->query('interval', 'day');
        if (!in_array($interval, ['day', 'week', 'month'], true)) {
            $interval = 'day';
        }

        $fileName = "analytics-workspace-{$workspace->id}.csv";

        return response()->streamDownload(function () use ($workspace, $days, $interval, $analyticsService) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['section', 'key', 'value', 'extra']);

            // volume_trends
            foreach ($analyticsService->getVolumeTrends($workspace, $days, $interval) as $row) {
                fputcsv($out, [
                    'volume_trends',
                    $row['date'] ?? ($row['period'] ?? ''),
                    $row['total'] ?? 0,
                    json_encode($row),
                ]);
            }

            // source_distribution
            foreach ($analyticsService->getSourceDistribution($workspace, 50) as $row) {
                fputcsv($out, [
                    'source_distribution',
                    $row['source'] ?? 'Unknown',
                    $row['count'] ?? 0,
                    json_encode($row),
                ]);
            }

            // sentiment_distribution
            $sent = $analyticsService->getSentimentDistribution($workspace, $days);
            foreach (['positive', 'neutral', 'negative'] as $k) {
                $v = $sent[$k] ?? [];
                fputcsv($out, [
                    'sentiment_distribution',
                    $k,
                    $v['count'] ?? 0,
                    json_encode($v),
                ]);
            }

            // themes_with_trends
            foreach ($analyticsService->getTopThemesWithTrends($workspace, 50, $days) as $row) {
                fputcsv($out, [
                    'themes_with_trends',
                    $row['name'] ?? '',
                    $row['total_count'] ?? 0,
                    json_encode($row),
                ]);
            }

            // hourly_distribution
            foreach ($analyticsService->getHourlyDistribution($workspace, $days) as $row) {
                fputcsv($out, [
                    'hourly_distribution',
                    $row['label'] ?? (string) ($row['hour'] ?? ''),
                    $row['count'] ?? 0,
                    json_encode($row),
                ]);
            }

            // upload_activity
            foreach ($analyticsService->getUploadActivity($workspace, $days) as $row) {
                fputcsv($out, [
                    'upload_activity',
                    $row['date'] ?? '',
                    $row['upload_count'] ?? 0,
                    json_encode($row),
                ]);
            }

            // performance_metrics
            $perf = $analyticsService->getPerformanceMetrics($workspace, $days);
            foreach ($perf as $k => $v) {
                fputcsv($out, [
                    'performance_metrics',
                    $k,
                    is_scalar($v) ? $v : json_encode($v),
                    '',
                ]);
            }

            fclose($out);
        }, $fileName, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function workspaceZip(Request $request, int $workspaceId, AnalyticsService $analyticsService)
    {
        $workspace = $this->authorizeWorkspace($workspaceId);

        $days = (int) $request->query('days', 30);
        $days = max(1, min($days, 365));
        $interval = (string) $request->query('interval', 'day');
        if (!in_array($interval, ['day', 'week', 'month'], true)) {
            $interval = 'day';
        }

        $fileName = "workspace-export-{$workspace->id}.zip";

        return response()->streamDownload(function () use ($workspace, $days, $interval, $analyticsService) {
            $tmpPath = tempnam(sys_get_temp_dir(), 'ws_export_');
            if ($tmpPath === false) {
                throw new \RuntimeException('Failed to create temp file');
            }

            $zip = new \ZipArchive();
            if ($zip->open($tmpPath, \ZipArchive::OVERWRITE) !== true) {
                throw new \RuntimeException('Failed to create zip archive');
            }

            // metadata.json
            $zip->addFromString('metadata.json', json_encode([
                'workspace_id' => $workspace->id,
                'workspace_name' => $workspace->name,
                'generated_at' => now()->toIso8601String(),
                'days' => $days,
                'interval' => $interval,
            ], JSON_PRETTY_PRINT));

            // feedback.csv
            $zip->addFromString('feedback.csv', $this->buildFeedbackCsvString($workspace));

            // themes.csv
            $zip->addFromString('themes.csv', $this->buildThemesCsvString($workspace));

            // analytics.csv
            $zip->addFromString('analytics.csv', $this->buildAnalyticsCsvString($workspace, $days, $interval, $analyticsService));

            $zip->close();

            readfile($tmpPath);
            @unlink($tmpPath);
        }, $fileName, [
            'Content-Type' => 'application/zip',
        ]);
    }

    private function authorizeWorkspace(int $workspaceId): Workspace
    {
        $user = Auth::user();
        if (!$user) {
            abort(401, 'Unauthenticated');
        }

        $workspace = Workspace::query()
            ->where('id', $workspaceId)
            ->whereHas('users', function ($q) use ($user) {
                $q->where('user_id', $user->id);
            })
            ->first();

        if (!$workspace) {
            abort(403, 'You do not have access to this workspace');
        }

        return $workspace;
    }

    private function buildFeedbackCsvString(Workspace $workspace): string
    {
        $fh = fopen('php://temp', 'w+');
        fputcsv($fh, ['id', 'created_at', 'source', 'sentiment', 'sentiment_confidence', 'text']);

        FeedbackItem::query()
            ->where('workspace_id', $workspace->id)
            ->orderBy('id')
            ->chunk(500, function ($items) use ($fh) {
                foreach ($items as $item) {
                    fputcsv($fh, [
                        $item->id,
                        optional($item->created_at)->toIso8601String(),
                        $item->source,
                        $item->sentiment?->value ?? $item->sentiment,
                        $item->sentiment_confidence,
                        $item->text,
                    ]);
                }
            });

        rewind($fh);
        return stream_get_contents($fh) ?: '';
    }

    private function buildThemesCsvString(Workspace $workspace): string
    {
        $fh = fopen('php://temp', 'w+');
        fputcsv($fh, ['id', 'name', 'item_count', 'dominant_sentiment', 'keywords', 'last_processed_at']);

        Theme::query()
            ->where('workspace_id', $workspace->id)
            ->orderByDesc('item_count')
            ->chunk(200, function ($themes) use ($fh) {
                foreach ($themes as $theme) {
                    $keywords = is_array($theme->keywords) ? implode('|', $theme->keywords) : '';
                    fputcsv($fh, [
                        $theme->id,
                        $theme->name,
                        $theme->item_count,
                        $theme->dominant_sentiment,
                        $keywords,
                        optional($theme->last_processed_at)->toIso8601String(),
                    ]);
                }
            });

        rewind($fh);
        return stream_get_contents($fh) ?: '';
    }

    private function buildAnalyticsCsvString(Workspace $workspace, int $days, string $interval, AnalyticsService $analyticsService): string
    {
        $fh = fopen('php://temp', 'w+');
        fputcsv($fh, ['section', 'key', 'value', 'extra']);

        foreach ($analyticsService->getVolumeTrends($workspace, $days, $interval) as $row) {
            fputcsv($fh, ['volume_trends', $row['date'] ?? ($row['period'] ?? ''), $row['total'] ?? 0, json_encode($row)]);
        }
        foreach ($analyticsService->getSourceDistribution($workspace, 50) as $row) {
            fputcsv($fh, ['source_distribution', $row['source'] ?? 'Unknown', $row['count'] ?? 0, json_encode($row)]);
        }
        $sent = $analyticsService->getSentimentDistribution($workspace, $days);
        foreach (['positive', 'neutral', 'negative'] as $k) {
            $v = $sent[$k] ?? [];
            fputcsv($fh, ['sentiment_distribution', $k, $v['count'] ?? 0, json_encode($v)]);
        }
        foreach ($analyticsService->getTopThemesWithTrends($workspace, 50, $days) as $row) {
            fputcsv($fh, ['themes_with_trends', $row['name'] ?? '', $row['total_count'] ?? 0, json_encode($row)]);
        }
        foreach ($analyticsService->getHourlyDistribution($workspace, $days) as $row) {
            fputcsv($fh, ['hourly_distribution', $row['label'] ?? (string) ($row['hour'] ?? ''), $row['count'] ?? 0, json_encode($row)]);
        }
        foreach ($analyticsService->getUploadActivity($workspace, $days) as $row) {
            fputcsv($fh, ['upload_activity', $row['date'] ?? '', $row['upload_count'] ?? 0, json_encode($row)]);
        }
        $perf = $analyticsService->getPerformanceMetrics($workspace, $days);
        foreach ($perf as $k => $v) {
            fputcsv($fh, ['performance_metrics', $k, is_scalar($v) ? $v : json_encode($v), '']);
        }

        rewind($fh);
        return stream_get_contents($fh) ?: '';
    }
}

