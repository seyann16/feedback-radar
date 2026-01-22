<?php

namespace App\Http\Controllers;

use App\Models\FeedbackItem;
use App\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Database\Eloquent\Builder;

class FeedbackController extends Controller
{
    public function index(Request $request)
    {
        $validated = $request->validate([
            "workspace_id" => "required|integer",
            "page" => "integer|min:1",
            "per_page" => "integer|min:1|max:100",
            "search" => "nullable|string|max:255",
            "sentiment" => "nullable|string", // comma-separated: "positive,negative"
            "themes" => "nullable|string", // comma-separated IDs: "1,4,9"
            "start_date" => "nullable|date",
            "end_date" => "nullable|date|after_or_equal:start_date",
        ]);

        $workspaceId = $validated["workspace_id"];

        $user = $request->user();
        if (
            !$user->workspaces()->where("workspaces.id", $workspaceId)->exists()
        ) {
            return response()->json(
                ["message" => "Unauthorized workspace access"],
                403,
            );
        }

        $query = FeedbackItem::query()
            ->where("workspace_id", $workspaceId)
            ->with([
                "themes" => function ($q) {
                    $q->select("themes.id", "themes.name"); // Select only what we need
                },
            ]);

        if (!empty($validated["search"])) {
            $query->search($validated["search"]);
        }

        if (!empty($validated["sentiment"])) {
            $sentiments = explode(",", $validated["sentiment"]);
            $query->whereIn("sentiment", $sentiments);
        }

        if (!empty($validated["themes"])) {
            $themeIds = explode(",", $validated["themes"]);
            $query->whereHas("themes", function (Builder $q) use ($themeIds) {
                $q->whereIn("themes.id", $themeIds);
            });
        }

        if (
            !empty($validated["start_date"]) &&
            !empty($validated["end_date"])
        ) {
            $query->whereBetween("created_at", [
                $validated["start_date"],
                $validated["end_date"],
            ]);
        }

        $perPage = $validated["per_page"] ?? 50;
        $results = $query->orderBy("created_at", "desc")->paginate($perPage);

        return response()->json([
            "data" => $results->items(),
            "meta" => [
                "current_page" => $results->currentPage(),
                "per_page" => $results->perPage(),
                "total" => $results->total(),
                "total_pages" => $results->lastPage(),
                "has_more" => $results->hasMorePages(),
            ],
        ]);
    }
}
