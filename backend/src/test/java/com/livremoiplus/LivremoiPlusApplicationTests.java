package com.livremoiplus;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

@SpringBootTest
@TestPropertySource(properties = {
		"app.jwt.secret=bGl2cmVtb2lwbHVzLXRlc3Qtand0LXNlY3JldC1rZXktMzItYnl0ZXM=",
		"app.seed.enabled=false",
		"app.seed.books-enabled=false"
})
class LivremoiPlusApplicationTests {

	@Test
	void contextLoads() {
	}

}
