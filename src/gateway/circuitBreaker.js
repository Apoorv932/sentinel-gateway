export class circuitBreaker {

    constructor({ name, Threshold = 3, MAX_TIMEOUT = 15000 }) {
        this.name = name,
            this.Threshold = Threshold,
            this.MAX_TIMEOUT = MAX_TIMEOUT,
            this.state = "CLOSED",
            this.isTesting = false

        this.failureCount = 0,
            this.nextAtemptTime = 0
    }

    canRequest()//whether the gateway can send request to he service or not
    {
        if (this.state === "CLOSED") {
            return true
        }

        else if (this.state == "OPEN") {
            if (Date.now() > this.nextAtemptTime) {
                this.state = "HALF-OPEN"
                this.isTesting = true
                console.log(`Service:${this.name} switched form OPEN to HALF-OPEN`)
                return true
            }
            else {
                return false
            }

        }
        else//HALF-OPEN CASE
        {
            if (!this.isTesting) {
                this.isTesting = true
                return true
            }
            else {
                return false
            }

        }
    }

    recordSuccess() {

        if (this.state !== "CLOSED") {
            console.log(
                `[CircuitBreaker] ${this.name}: ${this.state} -> CLOSED (service recovered)`
            );
        }

        this.state = "CLOSED"
        this.failureCount = 0,
            this.nextAtemptTime = 0,
            this.isTesting = false


    }

    recordFailure()
    {
        this.failureCount+=1
        this.isTesting=false

        if(this.state==="HALF-OPEN" || this.failureCount>=this.Threshold)
        {
            const prev_state=this.state
            this.nextAtemptTime=Date.now()+this.MAX_TIMEOUT
            this.state="OPEN"
            console.log(
        `[CircuitBreaker] ${this.name}: ${prev_state} -> OPEN (blocking for ${this.MAX_TIMEOUT / 1000
        }s)`
      );
      return;

        }
        console.log(
      `[CircuitBreaker] ${this.name}: failure ${this.failureCount}/${this.Threshold} (staying CLOSED)`
    );


    }




}