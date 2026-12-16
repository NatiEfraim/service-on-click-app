from pathlib import Path
import subprocess
root=Path('C:/Users/danielkam/Documents/GitHub/service-on-click-api')
exe='C:/Program Files/WindowsApps/OpenAI.Codex_26.1212.2500.0_x64__2p2nqsd0c76g0/app/resources/codex.exe'
def put(name, body):
 p=root/name
 if p.exists():
  old=p.read_text(encoding='utf-8'); patch='*** Update File: '+str(p)+'\n@@\n'+''.join('-'+x+'\n' for x in old.splitlines())+''.join('+'+x+'\n' for x in body.splitlines())
 else: patch='*** Add File: '+str(p)+'\n'+''.join('+'+x+'\n' for x in body.splitlines())
 subprocess.run([exe,'--codex-run-as-apply-patch','*** Begin Patch\n'+patch+'*** End Patch'],check=True)
def edit(name, fn): put(name,fn((root/name).read_text(encoding='utf-8')))
put('database/migrations/2026_12_16_120000_create_vatican_sync_runs.php', '''<?php
use Illuminate\\Database\\Migrations\\Migration;
use Illuminate\\Database\\Schema\\Blueprint;
use Illuminate\\Support\\Facades\\Schema;
return new class extends Migration {
 public function up(): void {
  Schema::create('vatican_sync_runs', function (Blueprint $t) {
   $t->uuid('id')->primary(); $t->string('kind'); $t->string('active_kind')->nullable()->unique();
   $t->string('status'); $t->unsignedBigInteger('unit_id')->nullable();
   $t->unsignedInteger('processed')->default(0); $t->unsignedInteger('total')->nullable();
   $t->unsignedInteger('version')->default(0); $t->unsignedInteger('page')->default(1);
   $t->longText('snapshot'); $t->text('counts'); $t->text('message'); $t->timestamps();
  });
 }
 public function down(): void { Schema::dropIfExists('vatican_sync_runs'); }
};
''')
put('app/Models/VaticanSyncRun.php', '''<?php
namespace App\\Models;
use Illuminate\\Database\\Eloquent\\Model;
class VaticanSyncRun extends Model {
 public $incrementing = false;
 protected $keyType = 'string';
 protected $guarded = [];
 protected $casts = ['snapshot'=>'array', 'counts'=>'array', 'processed'=>'integer', 'total'=>'integer', 'unit_id'=>'integer', 'version'=>'integer', 'page'=>'integer'];
 public function contract(): array {
  return $this->only(['id','kind','status','processed','total','counts','message','unit_id']) +
   ['progress'=>$this->status === 'completed' ? 100 : ($this->total ? min(99, (int) floor(100*$this->processed/$this->total)) : null)];
 }
}
''')
put('app/Jobs/VaticanSyncStep.php', '''<?php
namespace App\\Jobs;
use App\\Services\\VaticanSyncCoordinator;
use Illuminate\\Contracts\\Queue\\ShouldQueue;
use Illuminate\\Foundation\\Queue\\Queueable;
class VaticanSyncStep implements ShouldQueue {
 use Queueable;
 public $tries = 3;
 public $timeout = 60;
 public $failOnTimeout = true;
 public function __construct(public string $runId, public int $version) {}
 public function backoff(): array { return [10,30]; }
 public function handle(VaticanSyncCoordinator $sync): void { $sync->step($this->runId, $this->version); }
 public function failed(?\\Throwable $e): void { app(VaticanSyncCoordinator::class)->fail($this->runId, $this->version); }
}
''')
put('app/Services/VaticanSyncCoordinator.php', '''<?php
namespace App\\Services;
use App\\Models\\VaticanSyncRun;
use App\\Models\\Unit;
use App\\Jobs\\VaticanSyncStep;
use App\\Enums\\HttpStatusCodeEnum;
use Illuminate\\Support\\Facades\\DB;
use Illuminate\\Support\\Facades\\Queue;
use Illuminate\\Support\\Str;
use Illuminate\\Database\\UniqueConstraintViolationException;
class VaticanSyncCoordinator {
 public function __construct(private VaticanService $api, private VaticanSyncService $sync) {}
 /** A database unique key is the reservation; it never expires while a worker is delayed. */
 public function start(string $kind, ?int $unitId = null, bool $queued = true): array {
  try {
   return DB::transaction(function () use ($kind,$unitId,$queued) {
    $run = VaticanSyncRun::create(['id'=>(string) Str::uuid(),'kind'=>$kind,'active_kind'=>$kind,'unit_id'=>$unitId,'status'=>'queued','snapshot'=>[],'counts'=>[],'message'=>'Queued.']);
    if ($queued) $this->enqueue($run);
    return [$run, true];
   });
  } catch (UniqueConstraintViolationException $e) {
   $run = VaticanSyncRun::where('active_kind',$kind)->first();
   if (!$run) throw $e;
   return [$run,false];
  }
 }
 private function enqueue(VaticanSyncRun $run): void {
  // Same DB connection as state: enqueue and checkpoint commit atomically, including after a worker crash.
  config(['queue.connections.vatican'=>['driver'=>'database','connection'=>config('database.default'),'table'=>'jobs','queue'=>'vatican','retry_after'=>90,'after_commit'=>false]]);
  Queue::connection('vatican')->push(new VaticanSyncStep($run->id,$run->version), '', 'vatican');
 }
 public function fail(string $id, int $version): void {
  VaticanSyncRun::whereKey($id)->where('version',$version)->whereNotNull('active_kind')->update(['status'=>'failed','active_kind'=>null,'snapshot'=>'[]','message'=>'Sync failed; inspect the worker log before starting a new run.']);
 }
 public function step(string $id, int $version): void {
  DB::transaction(function () use ($id,$version) {
   $run = VaticanSyncRun::whereKey($id)->lockForUpdate()->firstOrFail();
   if ($run->active_kind === null || $run->version !== $version) return;
   if (in_array($run->status,['queued','fetching'])) {
    $run->status='fetching';
    if ($run->kind === 'users') {
     $unit = $run->unit_id ? Unit::withVatican()->find($run->unit_id) : $this->sync->hatalVaticanUnit();
     if (!$unit || !$unit->in_system || !$unit->is_active || $unit->is_deleted || !$unit->vatican_id) throw new \\RuntimeException('Invalid sync unit.');
     $run->unit_id=$unit->id;
     $page=$this->api->unitUsersPage((string) $unit->vatican_id,$run->page);
     $run->snapshot=array_merge($run->snapshot,$page['rows']);
     $run->page++;
     $complete=$page['complete'];
    } else {
     $rows=$this->api->{$run->kind}();
     if ($rows instanceof HttpStatusCodeEnum || !$rows) throw new \\RuntimeException('Empty or failed snapshot.');
     $run->snapshot=$rows; $complete=true;
    }
    if ($complete) {
     if (!$run->snapshot) throw new \\RuntimeException('Empty snapshot.');
     if ($run->kind === 'users' && !collect($run->snapshot)->contains(fn ($p) => preg_match(PersonLookupService::PERSONAL_NUMBER_REGEX,(string) $p['personal_number']) === 1)) throw new \\RuntimeException('No valid identities.');
     $run->total=count($run->snapshot); $run->status='processing';
     if ($run->kind === 'units') $run->counts=['linked'=>$this->sync->linkExistingUnits($run->snapshot)];
    }
   } elseif ($run->status === 'processing') {
    $rows=array_slice($run->snapshot,$run->processed,50);
    $result=match ($run->kind) {
     'units'=>$this->sync->syncUnits($rows,false,false),
     'ranks'=>$this->sync->syncRanks($rows,false),
     'users'=>$this->sync->syncUsers(Unit::withVatican()->findOrFail($run->unit_id),$rows,false,true),
    };
    if (!$result['ok']) throw new \\RuntimeException($result['message']);
    $counts=$run->counts;
    foreach ($result['counts'] as $key=>$count) $counts[$key]=($counts[$key] ?? 0)+$count;
    $run->counts=$counts; $run->processed+=count($rows);
    if ($run->processed === $run->total) $run->status='finalizing';
   } elseif ($run->status === 'finalizing') {
    if ($run->total === null || $run->processed !== $run->total) throw new \\RuntimeException('Incomplete snapshot.');
    $counts=$run->counts;
    foreach ($this->sync->finalizeSnapshot($run->kind,$run->snapshot,$run->unit_id) as $key=>$value) $counts[$key]=$value;
    $run->counts=$counts; $run->status='completed'; $run->active_kind=null; $run->snapshot=[];
   }
   $run->message=ucfirst($run->status).'.'; $run->version++; $run->save();
   if ($run->active_kind !== null) $this->enqueue($run);
  });
 }
}
''')
