<?php 

namespace Tests\Browser;

use App\Models\User;
use App\Models\Workspace;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Laravel\Dusk\Browser;
use Tests\DuskTestCase;

class AuthFlowTest extends DuskTestCase
{
    use DatabaseMigrations;

    /** @test */
    public function user_can_register_and_login()
    {
        $this->browse(function (Browser $browser) {
            // Register
            $browser->visit('/register')
                    ->type('name', 'Test User')
                    ->type('email', 'test@example.com')
                    ->type('password', 'password123')
                    ->type('password_confirmation', 'password123')
                    ->check('terms')
                    ->press('Create account')
                    ->waitForLocation('/dashboard')
                    ->assertPathIs('/dashboard')
                    ->assertSee('Welcome to your feedback analytics dashboard');

            // Logout
            $browser->click('[aria-label="User menu"]')
                    ->click('text=Sign out')
                    ->waitForLocation('login')
                    ->assertPathIs('/login');

            // Login
            $browser->type('email', 'test@example.com')
                    ->type('password', 'password123')
                    ->press('Sign in')
                    ->waitForLocation('/dashboard')
                    ->assertPathIs('/dashboard');
        });
    }

    public function user_cannot_login_with_invalid_credentials()
    {
        User::factory()->create([
            'email' => 'test@example.com',
            'password' => bcrypt('password123'),
        ]);

        $this->browse(function (Browser $browser) {
            $browser->visit('/login')
                    ->type('email', 'test@example.com')
                    ->type('password', 'wrongpassword')
                    ->press('Sign in')
                    ->waitForText('Invalid email or password')
                    ->assertSee('Invalid email or password');
        });
    }

    /** @test */
    public function protected_routes_redirect_to_login()
    {
        $this->browse(function (Browser $browser) {
            $browser->visit('/dashboard')
                    ->waitForLocation('/login')
                    ->assertPathIs('/login');
        });
    }

    /** @test */
    public function user_can_switch_workspaces()
    {
        $user = User::factory()->create();
        $workspace1 = Workspace::factory()->create(['owner_id', $user->id]);
        $workspace2 = Workspace::factory()->create();

        $workspace1->users()->attach($user->id, ['role' => 'owner']);
        $workspace2->users()->attach($user->id, ['role' => 'member']);

        $this->browse(function (Browser $browser) use ($user, $workspace1, $workspace2) {
            $browser->loginAs($user)
                    ->visit('/dashboard')
                    ->assertSee($workspace1->name)
                    ->click('[aria-label="Switch workspace"]')
                    ->waitForText($workspace2->name)
                    ->click('text=' . $workspace2->name)
                    ->waitForText('Workspace switched')
                    ->assertSee($workspace2->name);
        });
    }
}
