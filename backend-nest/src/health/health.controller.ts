import { Controller, Get } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";

@Controller()
@SkipThrottle()
export class HealthController {
    @Get("health")
    health() {
        return { status: "healthy", service: "Chess Backend", timestamp: new Date().toISOString() };
    }
}
